/**
 * Reads the claims of a JWT (no signature check — only for UI decisions; the
 * server verifies every token itself).
 */
export const decodeJwt = (token) => {
    const segment = typeof token === 'string' ? token.split('.')[1] : null;
    if (!segment || typeof global.atob !== 'function') return null;
    try {
        const base64 = segment.replace(/-/g, '+').replace(/_/g, '/');
        return JSON.parse(global.atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '=')));
    } catch (error) {
        return null;
    }
};

/**
 * True while a signed-in session still needs the phone code: the server's
 * access-token hook keeps the role "anon" until then (migration
 * 20261205200000_phone_otp_login.sql).
 */
export const needsPhoneVerification = (session) => {
    const claims = decodeJwt(session?.access_token);
    return !!claims && claims.role !== 'authenticated';
};
