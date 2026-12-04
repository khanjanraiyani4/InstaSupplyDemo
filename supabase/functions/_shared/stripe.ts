import Stripe from 'npm:stripe@17.7.0';

/**
 * Stripe client for Edge Functions. The secret key comes from the function
 * secret STRIPE_SECRET_KEY (set with `supabase secrets set`), never the app.
 *
 * This demo refuses live keys so it can never take a real payment by mistake.
 */
export const getStripe = (): Stripe => {
    const key = Deno.env.get('STRIPE_SECRET_KEY') ?? '';
    if (!key.startsWith('sk_test_') && !key.startsWith('rk_test_')) {
        throw new Error('STRIPE_SECRET_KEY must be a Stripe TEST secret key (sk_test_…).');
    }
    return new Stripe(key, {
        apiVersion: '2025-02-24.acacia',
        httpClient: Stripe.createFetchHttpClient(),
    });
};

export const cryptoProvider = Stripe.createSubtleCryptoProvider();

export const CURRENCY = 'cad';

/** Dollars (numeric from Postgres) → integer cents for Stripe. */
export const toCents = (amount: number | string) => Math.round(Number(amount) * 100);

export type { Stripe };
