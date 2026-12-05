// supabase/functions/_shared/auth.ts: Edge Functions accept only sessions that
// finished both sign-in steps (password + phone code).
const { decodeJwtClaims, requireVerifiedUser } = require('../supabase/functions/_shared/auth.ts');

/* global Buffer */
const b64url = (obj) =>
    Buffer.from(JSON.stringify(obj)).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/[=]+$/, '');
const bearer = (claims) => `Bearer ${b64url({ alg: 'HS256' })}.${b64url(claims)}.signature`;

const clientFor = (user, error = null) => ({
    auth: { getUser: jest.fn().mockResolvedValue({ data: { user }, error }) },
});

const bodyOf = async (response) => ({ status: response.status, ...(await response.json()) });

describe('requireVerifiedUser', () => {
    const user = { id: 'user-1' };

    it('accepts a phone-verified session (role authenticated)', async () => {
        const result = await requireVerifiedUser(clientFor(user), bearer({ sub: 'user-1', role: 'authenticated' }));
        expect(result.user).toBe(user);
        expect(result.response).toBeUndefined();
    });

    it('refuses a password-only session (role anon from the access-token hook)', async () => {
        const result = await requireVerifiedUser(
            clientFor(user),
            bearer({ sub: 'user-1', role: 'anon', phone_verification: 'required' }),
        );
        expect(result.user).toBeUndefined();
        await expect(bodyOf(result.response)).resolves.toMatchObject({
            status: 403,
            error: { code: 'PHONE_VERIFICATION_REQUIRED' },
        });
    });

    it('refuses a token whose subject is not the verified user', async () => {
        const result = await requireVerifiedUser(clientFor(user), bearer({ sub: 'someone-else', role: 'authenticated' }));
        expect(result.response.status).toBe(403);
    });

    it('refuses an expired or invalid session', async () => {
        const result = await requireVerifiedUser(clientFor(null, new Error('bad jwt')), bearer({ role: 'authenticated' }));
        await expect(bodyOf(result.response)).resolves.toMatchObject({ status: 401, error: { code: 'UNAUTHORIZED' } });
    });

    it('refuses a malformed header', async () => {
        const result = await requireVerifiedUser(clientFor(user), 'Bearer not-a-jwt');
        expect(result.response.status).toBe(403);
    });
});

describe('decodeJwtClaims', () => {
    it('reads base64url payloads', () => {
        expect(decodeJwtClaims(bearer({ sub: 'a', role: 'authenticated', name: 'Zoë/+' }))).toMatchObject({
            sub: 'a',
            role: 'authenticated',
            name: 'Zoë/+',
        });
    });

    it('returns null for garbage', () => {
        expect(decodeJwtClaims('')).toBeNull();
        expect(decodeJwtClaims('Bearer a.%%%.c')).toBeNull();
    });
});
