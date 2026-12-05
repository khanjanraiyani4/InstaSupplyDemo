import type { SupabaseClient, User } from 'jsr:@supabase/supabase-js@2';
import { errorResponse } from './http.ts';

/**
 * The signed-in user for an Edge Function request, only if they finished BOTH
 * sign-in steps (email + password, then the phone code).
 *
 * `auth.getUser()` alone is not enough: a password-only session is a valid
 * Supabase session too. The custom_access_token_hook gives it role "anon"
 * until the phone step is done, so the database already refuses it — but a
 * function that acts with the service role (e.g. cancel-order) must check the
 * role itself.
 *
 * getUser() verifies the token with the Auth server first, so the claims read
 * here come from a genuine, current token.
 *
 * Returns { user } or { response } (an error to return as-is).
 */
export const requireVerifiedUser = async (
    userClient: SupabaseClient,
    authHeader: string,
): Promise<{ user: User; response?: never } | { user?: never; response: Response }> => {
    const { data, error } = await userClient.auth.getUser();
    const user = data?.user;
    if (error || !user) {
        return { response: errorResponse(401, 'UNAUTHORIZED', 'Your session has expired. Sign in again.') };
    }

    const claims = decodeJwtClaims(authHeader);
    if (claims?.role !== 'authenticated' || claims?.sub !== user.id) {
        return {
            response: errorResponse(
                403,
                'PHONE_VERIFICATION_REQUIRED',
                'Finish signing in with the code sent to your phone.',
            ),
        };
    }
    return { user };
};

/** Payload of a "Bearer <jwt>" header (no signature check — see above). */
export const decodeJwtClaims = (authHeader: string): Record<string, unknown> | null => {
    try {
        const token = authHeader.replace(/^Bearer\s+/i, '');
        const payload = token.split('.')[1];
        if (!payload) return null;
        const base64 = payload.replace(/-/g, '+').replace(/_/g, '/');
        const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
        // UTF-8 (claims include user_metadata, e.g. names with accents).
        const bytes = Uint8Array.from(atob(padded), c => c.charCodeAt(0));
        const claims = JSON.parse(new TextDecoder().decode(bytes));
        return claims && typeof claims === 'object' ? claims : null;
    } catch {
        return null;
    }
};
