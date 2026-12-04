// Stripe webhook — the ONLY place an order becomes `paid`.
//
//   POST /functions/v1/stripe-webhook      (called by Stripe, not the app)
//
// Deployed with JWT verification OFF (Stripe has no Supabase token); every
// request is authenticated instead by verifying the `Stripe-Signature` header
// with STRIPE_WEBHOOK_SECRET. Unsigned / tampered requests get 400.
//
// Handled events:
//   payment_intent.succeeded       → payments.succeeded, orders pending|payment_failed → paid
//   payment_intent.payment_failed  → payments.failed,    orders pending → payment_failed
//   payment_intent.processing      → payments.processing
//   payment_intent.canceled        → payments.cancelled
//
// Updates are conditional, so Stripe retries / duplicate events are harmless.

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { errorResponse, json } from '../_shared/http.ts';
import { cryptoProvider, getStripe, toCents, type Stripe } from '../_shared/stripe.ts';

const admin = createClient(
    Deno.env.get('SUPABASE_URL') ?? '',
    Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '',
    { auth: { persistSession: false, autoRefreshToken: false } },
);

const now = () => new Date().toISOString();

/** The order this intent belongs to, from OUR payments table (not Stripe metadata). */
const findPayment = async (intentId: string) => {
    const { data, error } = await admin
        .from('payments')
        .select('id, order_id, amount')
        .eq('stripe_payment_intent_id', intentId)
        .maybeSingle();
    if (error) throw error;
    return data;
};

const handleSucceeded = async (intent: Stripe.PaymentIntent) => {
    const payment = await findPayment(intent.id);
    if (!payment) {
        console.warn('stripe-webhook: no payment row for intent', intent.id);
        return;
    }

    const { data: order, error: orderError } = await admin
        .from('orders')
        .select('id, total_amount')
        .eq('id', payment.order_id)
        .maybeSingle();
    if (orderError) throw orderError;
    if (!order) return;

    // Never mark paid if Stripe captured a different amount than the order.
    if (intent.amount_received !== toCents(order.total_amount) || intent.currency !== 'cad') {
        console.error('stripe-webhook: amount mismatch', {
            intent: intent.id,
            received: intent.amount_received,
            expected: toCents(order.total_amount),
        });
        return;
    }

    const { error: payError } = await admin
        .from('payments')
        .update({ status: 'succeeded', updated_at: now() })
        .eq('id', payment.id);
    if (payError) throw payError;

    const { error: updError } = await admin
        .from('orders')
        .update({ status: 'paid', updated_at: now() })
        .eq('id', order.id)
        .in('status', ['pending', 'payment_failed']);
    if (updError) throw updError;
};

const setPaymentStatus = async (intent: Stripe.PaymentIntent, status: string) => {
    const { error } = await admin
        .from('payments')
        .update({ status, updated_at: now() })
        .eq('stripe_payment_intent_id', intent.id)
        .neq('status', 'succeeded');
    if (error) throw error;
};

const handleFailed = async (intent: Stripe.PaymentIntent) => {
    await setPaymentStatus(intent, 'failed');
    const payment = await findPayment(intent.id);
    if (!payment) return;
    const { error } = await admin
        .from('orders')
        .update({ status: 'payment_failed', updated_at: now() })
        .eq('id', payment.order_id)
        .eq('status', 'pending');
    if (error) throw error;
};

Deno.serve(async (req) => {
    if (req.method !== 'POST') return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use POST.');

    const signature = req.headers.get('Stripe-Signature');
    const secret = Deno.env.get('STRIPE_WEBHOOK_SECRET');
    if (!signature || !secret) {
        return errorResponse(400, 'BAD_SIGNATURE', 'Missing Stripe signature.');
    }

    let stripe: Stripe;
    try {
        stripe = getStripe();
    } catch (err) {
        console.error('stripe-webhook: stripe config', err);
        return errorResponse(500, 'PAYMENTS_NOT_CONFIGURED', 'Payments are not set up.');
    }

    // The raw body is required for signature verification.
    const body = await req.text();
    let event: Stripe.Event;
    try {
        event = await stripe.webhooks.constructEventAsync(body, signature, secret, undefined, cryptoProvider);
    } catch (err) {
        console.warn('stripe-webhook: signature verification failed', (err as Error).message);
        return errorResponse(400, 'BAD_SIGNATURE', 'Invalid Stripe signature.');
    }

    try {
        const intent = event.data.object as Stripe.PaymentIntent;
        switch (event.type) {
            case 'payment_intent.succeeded':
                await handleSucceeded(intent);
                break;
            case 'payment_intent.payment_failed':
                await handleFailed(intent);
                break;
            case 'payment_intent.processing':
                await setPaymentStatus(intent, 'processing');
                break;
            case 'payment_intent.canceled':
                await setPaymentStatus(intent, 'cancelled');
                break;
            default:
                // Not an event we act on; acknowledge so Stripe stops retrying.
                break;
        }
    } catch (err) {
        // 500 → Stripe retries later.
        console.error('stripe-webhook: handling failed', event.type, err);
        return errorResponse(500, 'WEBHOOK_FAILED', 'Could not process the event.');
    }

    return json({ received: true });
});
