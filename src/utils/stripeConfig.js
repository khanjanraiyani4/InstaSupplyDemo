import { STRIPE_PUBLISHABLE_KEY } from '@env';

// Shown at the top of the Stripe payment sheet.
export const STRIPE_MERCHANT_NAME = 'InstaSupply';

// This demo only ever uses Stripe TEST mode: a live key is rejected so no real
// card can be charged by mistake.
export const STRIPE_KEY = STRIPE_PUBLISHABLE_KEY?.startsWith('pk_test_') ? STRIPE_PUBLISHABLE_KEY : '';

if (__DEV__ && !STRIPE_KEY) {
    console.warn(
        '[stripe] STRIPE_PUBLISHABLE_KEY must be a pk_test_ key in .env — card payments are disabled. ' +
            'Restart Metro with --reset-cache after changing .env.',
    );
}
