import type { SupabaseClient } from 'jsr:@supabase/supabase-js@2';
import { CURRENCY, toCents, type Stripe } from './stripe.ts';

/** Order statuses that still need payment (a checkout draft, not a placed order). */
export const UNPAID_ORDER_STATUSES = ['pending', 'payment_failed'];

const now = () => new Date().toISOString();

/**
 * Marks an order paid for a SUCCEEDED PaymentIntent. Used by the webhook and by
 * confirm-payment, so whichever runs first wins and the other is a no-op.
 *
 * Validation (all must pass, otherwise nothing changes):
 *  * the intent really is `succeeded` (read from Stripe, not from the app)
 *  * it is the intent recorded in OUR payments table for that order
 *  * the amount received equals the order total, in CAD
 *
 * Returns true when the order is (now) paid.
 */
export const markOrderPaid = async (admin: SupabaseClient, intent: Stripe.PaymentIntent): Promise<boolean> => {
    if (intent.status !== 'succeeded') return false;

    const { data: payment, error: paymentError } = await admin
        .from('payments')
        .select('id, order_id')
        .eq('stripe_payment_intent_id', intent.id)
        .maybeSingle();
    if (paymentError) throw paymentError;
    if (!payment) {
        console.warn('payments: no payment row for intent', intent.id);
        return false;
    }

    const { data: order, error: orderError } = await admin
        .from('orders')
        .select('id, total_amount, status')
        .eq('id', payment.order_id)
        .maybeSingle();
    if (orderError) throw orderError;
    if (!order) return false;
    // Cancelled (and refunded) orders never become paid again.
    if (order.status === 'cancelled') return false;

    if (intent.amount_received !== toCents(order.total_amount) || intent.currency !== CURRENCY) {
        console.error('payments: amount mismatch', {
            intent: intent.id,
            received: intent.amount_received,
            expected: toCents(order.total_amount),
        });
        return false;
    }

    const { error: payError } = await admin
        .from('payments')
        .update({ status: 'succeeded', updated_at: now() })
        .eq('id', payment.id)
        .neq('status', 'refunded'); // a replayed event must not undo a refund
    if (payError) throw payError;

    if (UNPAID_ORDER_STATUSES.includes(order.status)) {
        const { error: updError } = await admin
            .from('orders')
            .update({ status: 'paid', updated_at: now() })
            .eq('id', order.id)
            .in('status', UNPAID_ORDER_STATUSES);
        if (updError) throw updError;
    }
    return true;
};
