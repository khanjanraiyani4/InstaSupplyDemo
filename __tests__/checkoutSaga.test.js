import { runSaga } from 'redux-saga';
import { takeLatest } from 'redux-saga/effects';

jest.mock('@stripe/stripe-react-native', () => ({
    initPaymentSheet: jest.fn(),
    presentPaymentSheet: jest.fn(),
}));
jest.mock('../src/api/orderApi', () => ({
    orderApi: { placeOrderApi: jest.fn(), getOrdersApi: jest.fn(), getOrderDetailApi: jest.fn() },
}));
jest.mock('../src/api/paymentApi', () => ({
    paymentApi: { createPaymentIntentApi: jest.fn() },
}));
jest.mock('../src/utils/stripeConfig', () => ({
    STRIPE_KEY: 'pk_test_mock',
    STRIPE_MERCHANT_NAME: 'InstaSupply',
}));

const { initPaymentSheet, presentPaymentSheet } = require('@stripe/stripe-react-native');
const { orderApi } = require('../src/api/orderApi');
const { paymentApi } = require('../src/api/paymentApi');
const TYPES = require('../src/actions/types');

// Pull the placeOrder worker out of the root order saga.
const orderSaga = require('../src/saga/orderSaga').default;
const findWorker = (type) => {
    const gen = orderSaga();
    const { value } = gen.next(); // all([...])
    const effect = value.payload.find(e => e.payload?.args?.[0] === type);
    return effect.payload.args[1];
};

const state = {
    cart: { items: [{ productId: 'p1', quantity: 2 }], deliveryAddress: '12 King St W', checkoutRequestId: null },
    auth: { user: { email: 'jane@example.com' } },
};

const run = async (worker, action = { type: 'X' }) => {
    const dispatched = [];
    await runSaga({ dispatch: a => dispatched.push(a), getState: () => state }, worker, action).toPromise();
    return dispatched;
};

const placed = (actions) => actions.find(a => a.type === TYPES.PLACE_ORDER_SUCCESS);

beforeEach(() => {
    jest.clearAllMocks();
    orderApi.placeOrderApi.mockResolvedValue('order-1');
    paymentApi.createPaymentIntentApi.mockResolvedValue({ clientSecret: 'pi_secret_1' });
    initPaymentSheet.mockResolvedValue({});
    presentPaymentSheet.mockResolvedValue({});
});

describe('checkout (placeOrder saga)', () => {
    const placeOrder = findWorker(TYPES.PLACE_ORDER_START);

    it('pays with Stripe, then clears the cart and reports success', async () => {
        const actions = await run(placeOrder);
        expect(paymentApi.createPaymentIntentApi).toHaveBeenCalledWith('order-1');
        expect(initPaymentSheet).toHaveBeenCalledWith(
            expect.objectContaining({ paymentIntentClientSecret: 'pi_secret_1', merchantDisplayName: 'InstaSupply' }),
        );
        expect(actions.map(a => a.type)).toContain(TYPES.CLEAR_CART);
        expect(placed(actions)).toMatchObject({ data: 'order-1', payment: { status: 'succeeded' } });
    });

    it('keeps the order (unpaid) when the customer cancels the sheet', async () => {
        presentPaymentSheet.mockResolvedValue({ error: { code: 'Canceled', message: 'Canceled' } });
        const actions = await run(placeOrder);
        expect(placed(actions).payment).toEqual({ status: 'canceled' });
    });

    it('reports a card failure message', async () => {
        presentPaymentSheet.mockResolvedValue({ error: { code: 'Failed', message: 'Your card was declined.' } });
        const actions = await run(placeOrder);
        expect(placed(actions).payment).toEqual({ status: 'failed', error: 'Your card was declined.' });
    });

    it('does not show the sheet for an already-paid order', async () => {
        paymentApi.createPaymentIntentApi.mockResolvedValue({ alreadyPaid: true });
        const actions = await run(placeOrder);
        expect(presentPaymentSheet).not.toHaveBeenCalled();
        expect(placed(actions).payment).toEqual({ status: 'succeeded' });
    });

    it('still saves the order when the payment server is not set up', async () => {
        paymentApi.createPaymentIntentApi.mockRejectedValue(new Error('Payments are not set up yet.'));
        const actions = await run(placeOrder);
        expect(placed(actions)).toMatchObject({ data: 'order-1', payment: { status: 'failed', error: 'Payments are not set up yet.' } });
    });

    it('does not take payment when the order could not be created', async () => {
        orderApi.placeOrderApi.mockRejectedValue({ code: '22023', message: 'Your cart is empty' });
        const actions = await run(placeOrder);
        expect(paymentApi.createPaymentIntentApi).not.toHaveBeenCalled();
        expect(actions.find(a => a.type === TYPES.PLACE_ORDER_FAIL).error).toBe('Your cart is empty');
        expect(actions.map(a => a.type)).not.toContain(TYPES.CLEAR_CART);
    });
});

describe('Pay now (payOrder saga)', () => {
    const payOrder = findWorker(TYPES.PAY_ORDER_START);

    it('reports success for that order', async () => {
        const actions = await run(payOrder, { type: TYPES.PAY_ORDER_START, data: 'order-9' });
        expect(paymentApi.createPaymentIntentApi).toHaveBeenCalledWith('order-9');
        expect(actions).toContainEqual({ type: TYPES.PAY_ORDER_SUCCESS, data: { orderId: 'order-9', status: 'succeeded' } });
    });
});
