import { runSaga } from 'redux-saga';

jest.mock('@stripe/stripe-react-native', () => ({
    initPaymentSheet: jest.fn(),
    presentPaymentSheet: jest.fn(),
}));
jest.mock('../src/api/orderApi', () => ({
    orderApi: { placeOrderApi: jest.fn(), getOrdersApi: jest.fn(), getOrderDetailApi: jest.fn() },
}));
jest.mock('../src/api/driverApi', () => ({
    driverApi: { getRouteApi: jest.fn() },
}));
jest.mock('../src/api/paymentApi', () => ({
    paymentApi: { createPaymentIntentApi: jest.fn(), confirmPaymentApi: jest.fn(), cancelOrderApi: jest.fn() },
}));
jest.mock('../src/utils/stripeConfig', () => ({ STRIPE_KEY: 'pk_test_mock', STRIPE_MERCHANT_NAME: 'InstaSupply' }));

const { paymentApi } = require('../src/api/paymentApi');
const TYPES = require('../src/actions/types');
const orderAction = require('../src/actions/orderAction');
const orderReducer = require('../src/reducers/orderReducer').default;
const { canCancelOrder, getRefundInfo } = require('../src/utils/orderStatus');
const { refundPayment, recordRefund, toRefundState } = require('../supabase/functions/_shared/refunds.ts');

const orderSaga = require('../src/saga/orderSaga').default;
const findWorker = (type) => {
    const { value } = orderSaga().next(); // all([...])
    return value.payload.find(e => e.payload?.args?.[0] === type).payload.args[1];
};

const run = async (worker, action) => {
    const dispatched = [];
    await runSaga({ dispatch: a => dispatched.push(a), getState: () => ({}) }, worker, action).toPromise();
    return dispatched;
};

const apiError = (code, message = 'x') => Object.assign(new Error(message), { code });

beforeEach(() => jest.clearAllMocks());

// ── App: cancelOrder saga ────────────────────────────────────────────────────
describe('cancel order (saga)', () => {
    const cancelOrder = findWorker(TYPES.CANCEL_ORDER_START);

    it('reports success with the refund state and refreshes the order list', async () => {
        paymentApi.cancelOrderApi.mockResolvedValue({ cancelled: true, refund: { status: 'succeeded', amount: 42 } });
        const actions = await run(cancelOrder, orderAction.cancelOrderStart('o1'));

        expect(paymentApi.cancelOrderApi).toHaveBeenCalledWith('o1');
        expect(actions).toContainEqual(
            orderAction.cancelOrderSuccess({ orderId: 'o1', refund: { status: 'succeeded', amount: 42 } }),
        );
        expect(actions.map(a => a.type)).toContain(TYPES.GET_ORDERS_START);
    });

    it('explains when the driver already picked the order up, and reloads it', async () => {
        paymentApi.cancelOrderApi.mockRejectedValue(apiError('TOO_LATE_TO_CANCEL'));
        const actions = await run(cancelOrder, orderAction.cancelOrderStart('o1'));

        const fail = actions.find(a => a.type === TYPES.CANCEL_ORDER_FAIL);
        expect(fail.error).toMatch(/already picked up/);
        expect(actions).toContainEqual(orderAction.getOrderDetailStart('o1'));
        expect(actions.map(a => a.type)).not.toContain(TYPES.CANCEL_ORDER_SUCCESS);
    });

    it('shows a retry message on an unexpected server error', async () => {
        paymentApi.cancelOrderApi.mockRejectedValue(apiError('INTERNAL_ERROR'));
        const actions = await run(cancelOrder, orderAction.cancelOrderStart('o1'));
        expect(actions.find(a => a.type === TYPES.CANCEL_ORDER_FAIL).error).toMatch(/try again/);
    });

    it('treats a response without cancelled: true as a failure', async () => {
        paymentApi.cancelOrderApi.mockResolvedValue({});
        const actions = await run(cancelOrder, orderAction.cancelOrderStart('o1'));
        expect(actions.map(a => a.type)).toEqual([TYPES.CANCEL_ORDER_FAIL]);
    });
});

// ── App: reducer ─────────────────────────────────────────────────────────────
describe('cancel order (reducer)', () => {
    const base = {
        ...orderReducer(undefined, { type: '@@INIT' }),
        orders: [{ id: 'o1', status: 'assigned' }, { id: 'o2', status: 'paid' }],
        detail: {
            order: { id: 'o1', status: 'assigned', total_amount: 42 },
            payment: { status: 'succeeded', amount: 42, refund_status: null },
        },
    };

    it('marks the order cancelled and stores the refund state', () => {
        const s1 = orderReducer(base, orderAction.cancelOrderStart('o1'));
        expect(s1.cancelling).toBe(true);

        const s2 = orderReducer(s1, orderAction.cancelOrderSuccess({ orderId: 'o1', refund: { status: 'succeeded' } }));
        expect(s2.cancelling).toBe(false);
        expect(s2.detail.order.status).toBe('cancelled');
        expect(s2.detail.payment).toMatchObject({ status: 'refunded', refund_status: 'succeeded' });
        expect(s2.orders).toEqual([{ id: 'o1', status: 'cancelled' }, { id: 'o2', status: 'paid' }]);
    });

    it('keeps the payment succeeded while the refund is pending', () => {
        const s = orderReducer(base, orderAction.cancelOrderSuccess({ orderId: 'o1', refund: { status: 'pending' } }));
        expect(s.detail.payment).toMatchObject({ status: 'succeeded', refund_status: 'pending' });
    });

    it('stores the error on failure', () => {
        const s = orderReducer(base, orderAction.cancelOrderFailure('nope'));
        expect(s).toMatchObject({ cancelling: false, cancelError: 'nope' });
        expect(orderReducer(s, orderAction.clearCancelError()).cancelError).toBeNull();
    });
});

// ── App: when the button shows, refund copy ──────────────────────────────────
describe('canCancelOrder / getRefundInfo', () => {
    it.each([
        ['paid', null, true],
        ['assigned', 'assigned', true],
        ['assigned', 'picked_up', false],
        ['out_for_delivery', 'picked_up', false],
        ['delivered', 'delivered', false],
        ['cancelled', 'cancelled', false],
        ['pending', null, false],
        ['payment_failed', null, false],
    ])('order %s / delivery %s → %s', (orderStatus, deliveryStatus, expected) => {
        expect(canCancelOrder({ status: orderStatus }, deliveryStatus ? { status: deliveryStatus } : null)).toBe(expected);
    });

    it('describes each refund state', () => {
        expect(getRefundInfo(null)).toBeNull();
        expect(getRefundInfo({ status: 'refunded' }).state).toBe('succeeded');
        expect(getRefundInfo({ status: 'succeeded', refund_status: 'pending' }).state).toBe('pending');
        expect(getRefundInfo({ status: 'succeeded', refund_status: 'failed' }).state).toBe('failed');
        expect(getRefundInfo({ status: 'succeeded', refund_status: null })).toBeNull();
    });
});

// ── Server: refund helper (supabase/functions/_shared/refunds.ts) ────────────
// Minimal fake of the supabase-js query builder used by recordRefund.
const fakeAdmin = ({ updatedRows = [{ id: 'pay1' }], storedStatus = null } = {}) => {
    const calls = { update: null, filters: [] };
    const builder = {
        update(values) {
            calls.update = values;
            return builder;
        },
        select() {
            return builder;
        },
        eq(col, val) {
            calls.filters.push(['eq', col, val]);
            return builder;
        },
        or(expr) {
            calls.filters.push(['or', expr]);
            return builder;
        },
        maybeSingle: async () => ({ data: storedStatus ? { refund_status: storedStatus } : null, error: null }),
        then(resolve) {
            resolve({ data: calls.update ? updatedRows : [], error: null });
        },
    };
    return { calls, admin: { from: () => builder } };
};

const fakeStripe = ({ existing = [], created = { id: 're_new', status: 'succeeded', payment_intent: 'pi_1' } } = {}) => ({
    refunds: {
        list: jest.fn().mockResolvedValue({ data: existing }),
        create: jest.fn().mockResolvedValue(created),
    },
});

describe('refundPayment (server)', () => {
    const args = { orderId: 'order-1', paymentIntentId: 'pi_1' };

    it('creates one full refund with a per-order idempotency key', async () => {
        const stripe = fakeStripe();
        const { admin, calls } = fakeAdmin();

        await expect(refundPayment(admin, stripe, args)).resolves.toBe('succeeded');
        expect(stripe.refunds.create).toHaveBeenCalledTimes(1);
        const [params, options] = stripe.refunds.create.mock.calls[0];
        expect(params).toEqual({ payment_intent: 'pi_1', reason: 'requested_by_customer', metadata: { order_id: 'order-1' } });
        expect(params.amount).toBeUndefined(); // full amount
        expect(options).toEqual({ idempotencyKey: 'refund-order-order-1' });
        expect(calls.update).toMatchObject({ status: 'refunded', refund_status: 'succeeded', stripe_refund_id: 're_new' });
    });

    it('reuses an existing refund instead of refunding twice', async () => {
        const stripe = fakeStripe({ existing: [{ id: 're_old', status: 'pending', payment_intent: 'pi_1' }] });
        const { admin, calls } = fakeAdmin();

        await expect(refundPayment(admin, stripe, args)).resolves.toBe('pending');
        expect(stripe.refunds.create).not.toHaveBeenCalled();
        expect(calls.update).toMatchObject({ refund_status: 'pending', stripe_refund_id: 're_old' });
        expect(calls.update.status).toBeUndefined(); // still 'succeeded' until the refund lands
    });

    it('ignores earlier failed refunds and tries again', async () => {
        const stripe = fakeStripe({ existing: [{ id: 're_bad', status: 'failed', payment_intent: 'pi_1' }] });
        const { admin } = fakeAdmin();
        await refundPayment(admin, stripe, args);
        expect(stripe.refunds.create).toHaveBeenCalledTimes(1);
    });

    it('lets a Stripe outage bubble up so the refund stays pending', async () => {
        const stripe = fakeStripe();
        stripe.refunds.list.mockRejectedValue(new Error('Stripe down'));
        const { admin, calls } = fakeAdmin();
        await expect(refundPayment(admin, stripe, args)).rejects.toThrow('Stripe down');
        expect(calls.update).toBeNull();
    });
});

describe('recordRefund (server, webhook)', () => {
    it('never downgrades a refund that already succeeded', async () => {
        const { admin, calls } = fakeAdmin({ updatedRows: [], storedStatus: 'succeeded' });
        const state = await recordRefund(admin, { id: 're_1', status: 'pending', payment_intent: 'pi_1' });

        expect(calls.filters).toContainEqual(['or', 'refund_status.is.null,refund_status.neq.succeeded']);
        expect(state).toBe('succeeded');
    });

    it('records a failure reason', async () => {
        const { admin, calls } = fakeAdmin();
        await recordRefund(admin, { id: 're_1', status: 'failed', payment_intent: 'pi_1', failure_reason: 'expired_or_canceled_card' });
        expect(calls.update).toMatchObject({ refund_status: 'failed', refund_error: 'expired_or_canceled_card' });
    });

    it('ignores refunds without a PaymentIntent', async () => {
        const { admin, calls } = fakeAdmin();
        await expect(recordRefund(admin, { id: 're_1', status: 'succeeded', payment_intent: null })).resolves.toBeNull();
        expect(calls.update).toBeNull();
    });

    it('maps Stripe refund statuses', () => {
        expect(toRefundState('succeeded')).toBe('succeeded');
        expect(toRefundState('pending')).toBe('pending');
        expect(toRefundState('requires_action')).toBe('pending');
        expect(toRefundState('failed')).toBe('failed');
        expect(toRefundState('canceled')).toBe('failed');
    });
});
