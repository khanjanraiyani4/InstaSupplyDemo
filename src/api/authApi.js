import { supabase } from './supabase';

export const EMAIL_ALREADY_REGISTERED = 'EMAIL_ALREADY_REGISTERED';
export const PROFILE_NOT_FOUND = 'PROFILE_NOT_FOUND';

/**
 * POST signup.
 * The profile row is created by the `on_auth_user_created` database trigger from
 * this metadata. The role is always `customer` there, whatever the client sends;
 * `requested_role: 'driver'` only records a driver application
 * (driver_status = 'pending') that an admin must approve.
 */
const signUpApi = async ({ email, password, fullName, phone, role = 'customer' }) => {
    const { data, error } = await supabase.auth.signUp({
        email: email.trim().toLowerCase(),
        password,
        options: {
            data: {
                full_name: fullName.trim(),
                phone: phone?.trim() || null,
                requested_role: role === 'driver' ? 'driver' : 'customer',
            },
        },
    });
    if (error) throw error;

    // With email confirmation enabled, signing up with an existing email returns
    // an obfuscated user with no identities instead of an error.
    if (data.user && data.user.identities?.length === 0) {
        throw new Error(EMAIL_ALREADY_REGISTERED);
    }

    return { user: data.user, session: data.session };
};

const signInApi = async ({ email, password }) => {
    const { data, error } = await supabase.auth.signInWithPassword({
        email: email.trim().toLowerCase(),
        password,
    });
    if (error) throw error;
    return { user: data.user, session: data.session };
};

/**
 * Signs out and revokes the refresh token server-side. If the server can't be
 * reached, the local session is still removed so the device is signed out.
 */
const signOutApi = async () => {
    const { error } = await supabase.auth.signOut();
    if (error) {
        await supabase.auth.signOut({ scope: 'local' });
    }
};

/**
 * Sends a password-reset email. Supabase answers successfully whether or not
 * the address has an account, so callers must not infer that it exists.
 */
const forgotPasswordApi = async (email) => {
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase());
    if (error) throw error;
};

/** Reads the persisted session from MMKV (refreshing it if expired). */
const getSessionApi = async () => {
    const { data, error } = await supabase.auth.getSession();
    if (error) throw error;
    return data.session;
};

/** Own profile only — RLS limits `profiles` reads to `id = auth.uid()`. */
const getProfileApi = async (userId) => {
    const { data, error } = await supabase
        .from('profiles')
        .select('id, full_name, phone, role, driver_status, created_at, updated_at')
        .eq('id', userId)
        .maybeSingle();
    if (error) throw error;
    return data;
};

export const authApi = {
    signUpApi,
    signInApi,
    signOutApi,
    forgotPasswordApi,
    getSessionApi,
    getProfileApi,
};
