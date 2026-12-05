import { phoneOtpClient, supabase } from './supabase';
import { decodeJwt } from '../utils/jwt';

export const EMAIL_ALREADY_REGISTERED = 'EMAIL_ALREADY_REGISTERED';
export const PROFILE_NOT_FOUND = 'PROFILE_NOT_FOUND';
export const PHONE_NOT_SET = 'PHONE_NOT_SET';
export const PHONE_VERIFICATION_FAILED = 'PHONE_VERIFICATION_FAILED';

/**
 * POST signup.
 * The profile row is created by the `on_auth_user_created` database trigger from
 * this metadata. The server decides the role: `requested_role: 'driver'` creates
 * an approved driver (demo: auto-approved), anything else a customer.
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

/**
 * Step 2 of sign-in: texts a code to the account's phone (Supabase Auth phone
 * OTP; test numbers in the dashboard work without an SMS provider).
 * phone: E.164 with "+". Never creates an account.
 */
const sendPhoneCodeApi = async (phone) => {
    const { error } = await phoneOtpClient.auth.signInWithOtp({
        phone,
        options: { shouldCreateUser: false },
    });
    if (error) throw error;
};

/**
 * Checks the code, then upgrades the stored password session:
 *  1. verifyOtp on the separate client → a short OTP session for this user;
 *  2. complete_phone_verification(otp session id), sent with the password
 *     session — the server checks both logins belong to the same user;
 *  3. the OTP session is signed out; the password session is refreshed and
 *     its new access token has role "authenticated".
 * Resolves to the upgraded session.
 */
const verifyPhoneCodeApi = async ({ phone, code }) => {
    const { data, error } = await phoneOtpClient.auth.verifyOtp({ phone, token: code, type: 'sms' });
    if (error) throw error;

    const otpSessionId = decodeJwt(data.session?.access_token)?.session_id;
    try {
        if (!otpSessionId) throw new Error(PHONE_VERIFICATION_FAILED);
        const { error: rpcError } = await supabase.rpc('complete_phone_verification', {
            p_otp_session_id: otpSessionId,
        });
        if (rpcError) throw new Error(PHONE_VERIFICATION_FAILED);
    } finally {
        // Only this OTP session; the password session stays signed in.
        await phoneOtpClient.auth.signOut({ scope: 'local' }).catch(() => {});
    }

    const { data: refreshed, error: refreshError } = await supabase.auth.refreshSession();
    if (refreshError) throw refreshError;
    return refreshed.session;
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
    sendPhoneCodeApi,
    verifyPhoneCodeApi,
};
