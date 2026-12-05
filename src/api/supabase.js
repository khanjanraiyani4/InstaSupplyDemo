import 'react-native-url-polyfill/auto';
import { AppState } from 'react-native';
import { createClient, processLock } from '@supabase/supabase-js';
import { createMMKV } from 'react-native-mmkv';
import { SUPABASE_URL, SUPABASE_ANON_KEY } from '@env';
import { retryingFetch } from './retryingFetch';

/**
 * Refuse to start with a key that must never ship in a mobile app.
 * Legacy keys are JWTs carrying `role`; new-style secret keys start `sb_secret_`.
 */
const assertPublicKey = (key) => {
    if (key.startsWith('sb_secret_')) {
        throw new Error('SUPABASE_ANON_KEY is a secret key. Use the anon / publishable key.');
    }

    const segment = key.split('.')[1];
    if (!segment || typeof global.atob !== 'function') {
        return; // Not a JWT (e.g. a publishable key) — nothing to inspect.
    }

    let payload = null;
    try {
        const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
        payload = JSON.parse(global.atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
    } catch (err) {
        return;
    }
    if (payload?.role === 'service_role') {
        throw new Error('SUPABASE_ANON_KEY is the service-role key. Use the anon key.');
    }
};

if (!SUPABASE_URL || !SUPABASE_ANON_KEY) {
    throw new Error(
        'Missing SUPABASE_URL / SUPABASE_ANON_KEY. Copy .env.example to .env, fill it in, ' +
            'then restart Metro with `npm start -- --reset-cache`.',
    );
}
assertPublicKey(SUPABASE_ANON_KEY);

/**
 * Supabase session storage backed by MMKV (instead of AsyncStorage).
 * Kept in its own MMKV instance so clearing app data (`clearStorage`) and
 * signing out stay independent.
 */
const authStorage = createMMKV({
    id: 'supabase-auth',
});

const mmkvAuthStorage = {
    getItem: (key) => authStorage.getString(key) ?? null,
    setItem: (key, value) => {
        authStorage.set(key, value);
    },
    removeItem: (key) => {
        authStorage.remove(key);
    },
};

export const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
        storage: mmkvAuthStorage,
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false,
        lock: processLock,
    },
    // Retries once when an idle connection was dropped by the network (see retryingFetch).
    global: { fetch: retryingFetch },
});

/**
 * Second client, memory only, for the phone-code step of sign-in: its
 * short-lived OTP session must never replace the password session stored
 * by `supabase` (see authApi.verifyPhoneCodeApi).
 */
export const phoneOtpClient = createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
    auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: 'insta-phone-otp',
    },
    global: { fetch: retryingFetch },
});

// Refresh tokens only while the app is in the foreground; Supabase recommends
// this on React Native so a backgrounded app doesn't keep timers running.
AppState.addEventListener('change', (state) => {
    if (state === 'active') {
        supabase.auth.startAutoRefresh();
    } else {
        supabase.auth.stopAutoRefresh();
    }
});
