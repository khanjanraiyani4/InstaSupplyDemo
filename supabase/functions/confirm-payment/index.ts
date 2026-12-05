// Server-side check that an order's payment really succeeded.
//
//   POST /functions/v1/confirm-payment
//   body: { "order_id": "<uuid>" }
//
//   200 { "paid": true }                          order is paid (now or before)
//   200 { "paid": false, "status": "<stripe>" }   not paid (e.g. requires_payment_method)
//   4xx/5xx { "error": { "code", "message" } }
//
// The app calls this after the Stripe payment sheet reports success. The app's
// word is NOT trusted: the PaymentIntent is looked up from our payments table
// and retrieved from Stripe, and markOrderPaid() checks status and amount.
// The checkout only counts as "order placed" when this returns paid: true.
// (The stripe-webhook does the same independently, so either one is enough.)

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders, errorResponse, json } from '../_shared/http.ts';
import { requireVerifiedUser } from '../_shared/auth.ts';
import { getStripe } from '../_shared/stripe.ts';
import { markOrderPaid, UNPAID_ORDER_STATUSES } from '../_shared/payments.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
    if (req.method !== 'POST') return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use POST.');

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return errorResponse(401, 'UNAUTHORIZED', 'Sign in to confirm a payment.');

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
        .select('id, customer_id, status')
        .eq('id', orderId)
        .maybeSingle();
    if (orderError) {
        console.error('confirm-payment: order lookup failed', orderError);
        return errorResponse(500, 'INTERNAL_ERROR', 'Could not load the order. Please try again.');
    }
    if (!order || order.customer_id !== user.id) {
        return errorResponse(404, 'ORDER_NOT_FOUND', 'This order could not be found.');
    }
    if (!UNPAID_ORDER_STATUSES.includes(order.status)) {
        // Already paid (webhook got there first) or further along.
        return json({ paid: order.status !== 'cancelled' });
    }

    let stripe;
    try {
        stripe = getStripe();
    } catch (err) {
        console.error('confirm-payment: stripe config', err);
        return errorResponse(500, 'PAYMENTS_NOT_CONFIGURED', 'Payments are not set up yet.');
    }

    try {
        const { data: payment, error: paymentError } = await admin
            .from('payments')
            .select('stripe_payment_intent_id')
            .eq('order_id', order.id)
            .maybeSingle();
        if (paymentError) throw paymentError;
        if (!payment?.stripe_payment_intent_id) {
            return json({ paid: false, status: 'no_payment' });
        }

        const intent = await stripe.paymentIntents.retrieve(payment.stripe_payment_intent_id);
        const paid = await markOrderPaid(admin, intent);
        return json(paid ? { paid: true } : { paid: false, status: intent.status });
    } catch (err) {
        console.error('confirm-payment: failed', err);
        return errorResponse(502, 'CONFIRM_FAILED', 'Could not confirm the payment. Please try again.');
    }
});
