// Customer cancels one of their orders; a paid order is refunded in full.
//
//   POST /functions/v1/cancel-order
//   body: { "order_id": "<uuid>" }
//
//   200 { "cancelled": true, "refund": { "status", "amount" } }
//         refund.status: 'succeeded' | 'pending' | 'failed' | 'not_required'
//   409 { "error": { "code": "TOO_LATE_TO_CANCEL" | "NOT_CANCELLABLE", "message" } }
//   4xx/5xx { "error": { "code", "message" } }
//
// Rule: only before the driver picks the order up (status paid / assigned).
//
// Order of operations matters: the order is cancelled FIRST (atomically, in
// cancel_order_for_refund), so the driver stops; then the refund is sent. If
// Stripe fails, the order stays cancelled with the refund 'pending' and
// calling this again (or the stripe-webhook) completes it. Safe to retry:
// a second call never cancels twice or refunds twice.

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders, errorResponse, json } from '../_shared/http.ts';
import { requireVerifiedUser } from '../_shared/auth.ts';
import { getStripe } from '../_shared/stripe.ts';
import { refundPayment, type RefundState } from '../_shared/refunds.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
    if (req.method !== 'POST') return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use POST.');

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return errorResponse(401, 'UNAUTHORIZED', 'Sign in to cancel an order.');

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

    // Ownership is checked again inside the SQL function (customer_id = caller).
    const { data: outcome, error: cancelError } = await admin.rpc('cancel_order_for_refund', {
        p_order_id: orderId,
        p_customer_id: user.id,
    });
    if (cancelError) {
        console.error('cancel-order: cancel failed', cancelError);
        return errorResponse(500, 'INTERNAL_ERROR', 'Could not cancel the order. Please try again.');
    }

    switch (outcome?.result) {
        case 'not_found':
            return errorResponse(404, 'ORDER_NOT_FOUND', 'This order could not be found.');
        case 'too_late':
            return errorResponse(
                409,
                'TOO_LATE_TO_CANCEL',
                'Your driver has already picked up this order, so it can no longer be cancelled.',
            );
        case 'not_paid':
            return errorResponse(409, 'NOT_CANCELLABLE', 'This order was never paid, so there is nothing to cancel.');
        case 'cancelled':
        case 'already_cancelled':
            break;
        default:
            console.error('cancel-order: unexpected result', outcome);
            return errorResponse(500, 'INTERNAL_ERROR', 'Could not cancel the order. Please try again.');
    }

    const amount = Number(outcome.amount ?? 0);
    let refund: RefundState = (outcome.refund_status as RefundState | null) ?? 'not_required';

    if (refund === 'pending' && outcome.payment_intent_id) {
        try {
            refund = await refundPayment(admin, getStripe(), {
                orderId,
                paymentIntentId: outcome.payment_intent_id,
            });
        } catch (err) {
            // Order is cancelled; refund stays 'pending' and is retried.
            console.error('cancel-order: refund request failed', orderId, err);
            refund = 'pending';
        }
    }

    return json({ cancelled: true, refund: { status: refund, amount } });
});
