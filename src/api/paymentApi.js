import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './supabase';

/** Reads `{ error: { code, message } }` from a failed Edge Function response. */
const functionError = async (error) => {
    if (error instanceof FunctionsHttpError) {
        try {
            const body = await error.context.json();
            const err = new Error(body?.error?.message || 'Payment could not be started.');
            err.code = body?.error?.code;
            return err;
        } catch (_) {
            // fall through
        }
    }
    return error;
};

/**
 * Asks the server to create (or reuse) the Stripe PaymentIntent for an order.
 * The amount is taken from the order on the server, never sent from the app.
 * → { clientSecret, paymentIntentId, amount, currency } or { alreadyPaid: true }
 */
const createPaymentIntentApi = async (orderId) => {
    const { data, error } = await supabase.functions.invoke('create-payment-intent', {
        body: { order_id: orderId },
    });
    if (error) throw await functionError(error);
    return data;
};

/**
 * Asks the server to verify the order's payment with Stripe and mark it paid.
 * → { paid: true } or { paid: false, status }
 */
const confirmPaymentApi = async (orderId) => {
    const { data, error } = await supabase.functions.invoke('confirm-payment', {
        body: { order_id: orderId },
    });
    if (error) throw await functionError(error);
    return data;
};

/**
 * Cancels one of the customer's orders (allowed until the driver picks it up).
 * A paid order is refunded in full by the server. Safe to call again.
 * → { cancelled: true, refund: { status: 'succeeded'|'pending'|'failed'|'not_required', amount } }
 */
const cancelOrderApi = async (orderId) => {
    const { data, error } = await supabase.functions.invoke('cancel-order', {
        body: { order_id: orderId },
    });
    if (error) throw await functionError(error);
    return data;
};

export const paymentApi = {
    createPaymentIntentApi,
    confirmPaymentApi,
    cancelOrderApi,
};
