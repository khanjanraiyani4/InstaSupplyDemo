// Create (or reuse) a Stripe PaymentIntent for one of the caller's orders.
//
//   POST /functions/v1/create-payment-intent
//   body: { "order_id": "<uuid>" }
//
//   200 { "clientSecret", "paymentIntentId", "amount", "currency" }
//   200 { "alreadyPaid": true }                       when the order is paid
//   4xx/5xx { "error": { "code", "message" } }
//
// Security:
//  * The order is read with the CALLER's JWT, so RLS guarantees it is theirs.
//  * The amount comes from orders.total_amount (computed by place_order() from
//    product prices) — never from the request.
//  * One PaymentIntent per order (Stripe idempotency key + payments row), so a
//    double tap or retry can't create a second charge.
//  * The order is marked paid ONLY by the stripe-webhook function.

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders, errorResponse, json } from '../_shared/http.ts';
import { requireVerifiedUser } from '../_shared/auth.ts';
import { CURRENCY, getStripe, toCents } from '../_shared/stripe.ts';

const PAYABLE_ORDER_STATUSES = ['pending', 'payment_failed'];
const REUSABLE_INTENT_STATUSES = ['requires_payment_method', 'requires_confirmation', 'requires_action'];
const MIN_AMOUNT_CENTS = 50; // Stripe minimum for CAD
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
    if (req.method !== 'POST') return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use POST.');

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return errorResponse(401, 'UNAUTHORIZED', 'Sign in to pay for an order.');

    let orderId: unknown;
    try {
        ({ order_id: orderId } = await req.json());
    } catch {
        return errorResponse(400, 'INVALID_BODY', 'Send JSON: { "order_id": "<uuid>" }.');
    }
    if (typeof orderId !== 'string' || !UUID_RE.test(orderId)) {
        return errorResponse(400, 'INVALID_BODY', 'order_id must be a valid id.');
    }

    const url = Deno.env.get('SUPABASE_URL') ?? '';
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
        global: { headers: { Authorization: authHeader } },
        auth: { persistSession: false, autoRefreshToken: false },
    });
    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
        auth: { persistSession: false, autoRefreshToken: false },
    });

    // Both sign-in steps done (password + phone code), not just a valid session.
    const auth = await requireVerifiedUser(userClient, authHeader);
    if (auth.response) return auth.response;
    const user = auth.user;

    // RLS: only the caller's own order is visible here.
    const { data: order, error: orderError } = await userClient
        .from('orders')
        .select('id, customer_id, status, total_amount')
        .eq('id', orderId)
        .maybeSingle();
    if (orderError) {
        console.error('create-payment-intent: order lookup failed', orderError);
        return errorResponse(500, 'INTERNAL_ERROR', 'Could not load the order. Please try again.');
    }
    if (!order || order.customer_id !== user.id) {
        return errorResponse(404, 'ORDER_NOT_FOUND', 'This order could not be found.');
    }
    if (!PAYABLE_ORDER_STATUSES.includes(order.status)) {
        return json({ alreadyPaid: true });
    }

    const amountCents = toCents(order.total_amount);
    if (amountCents < MIN_AMOUNT_CENTS) {
        return errorResponse(400, 'AMOUNT_TOO_SMALL', 'The order total is too small to pay by card.');
    }

    let stripe;
    try {
        stripe = getStripe();
    } catch (err) {
        console.error('create-payment-intent: stripe config', err);
        return errorResponse(500, 'PAYMENTS_NOT_CONFIGURED', 'Payments are not set up yet.');
    }

    try {
        const { data: existing } = await admin
            .from('payments')
            .select('id, stripe_payment_intent_id, status')
            .eq('order_id', order.id)
            .maybeSingle();

        let intent = null;
        let idempotencyKey = `order-${order.id}-${amountCents}`;

        if (existing?.stripe_payment_intent_id) {
            const previous = await stripe.paymentIntents.retrieve(existing.stripe_payment_intent_id);

            if (previous.status === 'succeeded') {
                // Paid already; the webhook marks (or has marked) the order.
                return json({ alreadyPaid: true });
            }
            if (previous.status === 'processing') {
                return errorResponse(409, 'PAYMENT_PROCESSING', 'Your payment is still processing.');
            }
            if (
                REUSABLE_INTENT_STATUSES.includes(previous.status) &&
                previous.amount === amountCents &&
                previous.currency === CURRENCY
            ) {
                intent = previous;
            } else if (previous.status === 'canceled') {
                // A cancelled intent can't be reused; start a fresh one.
                idempotencyKey = `order-${order.id}-${amountCents}-${Date.now()}`;
            }
        }

        if (!intent) {
            intent = await stripe.paymentIntents.create(
                {
                    amount: amountCents,
                    currency: CURRENCY,
                    automatic_payment_methods: { enabled: true },
                    description: `InstaSupply order #${order.id.slice(0, 8).toUpperCase()}`,
                    metadata: { order_id: order.id, customer_id: user.id },
                },
                { idempotencyKey },
            );
        }

        const { error: upsertError } = await admin.from('payments').upsert(
            {
                order_id: order.id,
                customer_id: user.id,
                stripe_payment_intent_id: intent.id,
                amount: order.total_amount,
                currency: CURRENCY,
                status: 'pending',
                updated_at: new Date().toISOString(),
            },
            { onConflict: 'order_id' },
        );
        if (upsertError) throw upsertError;

        return json({
            clientSecret: intent.client_secret,
            paymentIntentId: intent.id,
            amount: Number(order.total_amount),
            currency: CURRENCY,
        });
    } catch (err) {
        console.error('create-payment-intent: failed', err);
        return errorResponse(502, 'PAYMENT_START_FAILED', 'Could not start the payment. Please try again.');
    }
});
