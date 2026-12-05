import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import type { Stripe } from './stripe.ts';

/**
 * Refunds for cancelled orders. Used by cancel-order (sends the refund) and
 * stripe-webhook (records what Stripe later reports).
 *
 * Never refunds twice:
 *  * payments.refund_status / stripe_refund_id are checked first
 *  * existing refunds on the PaymentIntent are reused (covers a lost response)
 *  * Stripe idempotency key `refund-order-<order id>` for concurrent calls
 */

export type RefundState = 'pending' | 'succeeded' | 'failed' | 'not_required';

const now = () => new Date().toISOString();

/** Stripe refund.status → our refund_status. */
export const toRefundState = (status: string | null | undefined): 'pending' | 'succeeded' | 'failed' => {
    if (status === 'succeeded') return 'succeeded';
    if (status === 'failed' || status === 'canceled') return 'failed';
    return 'pending'; // pending, requires_action
};

/**
 * Saves a Stripe refund's state on the payment row for its PaymentIntent.
 * A succeeded refund is final: later/out-of-order events can't undo it.
 */
export const recordRefund = async (
    admin: SupabaseClient,
    refund: Pick<Stripe.Refund, 'id' | 'status' | 'payment_intent' | 'failure_reason'>,
): Promise<RefundState | null> => {
    const intentId = typeof refund.payment_intent === 'string' ? refund.payment_intent : refund.payment_intent?.id;
    if (!intentId) return null;

    const state = toRefundState(refund.status);
    const update: Record<string, unknown> = {
        refund_status: state,
        stripe_refund_id: refund.id,
        updated_at: now(),
        refund_error: state === 'failed' ? refund.failure_reason ?? 'refund_failed' : null,
    };
    if (state === 'succeeded') {
        update.status = 'refunded';
        update.refunded_at = now();
    }

    const { data, error } = await admin
        .from('payments')
        .update(update)
        .eq('stripe_payment_intent_id', intentId)
        .or('refund_status.is.null,refund_status.neq.succeeded')
        .select('id');
    if (error) throw error;
    if (!data?.length) {
        // Unknown intent, or already refunded: report what is stored.
        const { data: row } = await admin
            .from('payments')
            .select('refund_status')
            .eq('stripe_payment_intent_id', intentId)
            .maybeSingle();
        return (row?.refund_status as RefundState) ?? null;
    }
    return state;
};

/**
 * Makes sure the PaymentIntent for a cancelled order is refunded in full.
 * Call only after cancel_order_for_refund() marked refund_status 'pending'.
 * Throws if Stripe can't be reached; the payment stays 'pending' for a retry.
 */
export const refundPayment = async (
    admin: SupabaseClient,
    stripe: Stripe,
    { orderId, paymentIntentId }: { orderId: string; paymentIntentId: string },
): Promise<RefundState> => {
    // A refund may already exist (earlier attempt whose response was lost).
    const existing = await stripe.refunds.list({ payment_intent: paymentIntentId, limit: 10 });
    let refund = existing.data.find(r => r.status !== 'failed' && r.status !== 'canceled');

    if (!refund) {
        refund = await stripe.refunds.create(
            {
                payment_intent: paymentIntentId,
                reason: 'requested_by_customer',
                metadata: { order_id: orderId },
            },
            { idempotencyKey: `refund-order-${orderId}` },
        );
    }

    return (await recordRefund(admin, refund)) ?? toRefundState(refund.status);
};
