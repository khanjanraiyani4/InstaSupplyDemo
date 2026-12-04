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
    paymentApi: { createPaymentIntentApi: jest.fn(), confirmPaymentApi: jest.fn() },
}));
jest.mock('redux-saga/effects', () => ({
    ...jest.requireActual('redux-saga/effects'),
    delay: () => jest.requireActual('redux-saga/effects').call(() => Promise.resolve()),
}));
const mockStripeConfig = { STRIPE_KEY: 'pk_test_mock' };
jest.mock('../src/utils/stripeConfig', () => ({
    get STRIPE_KEY() {
        return mockStripeConfig.STRIPE_KEY;
    },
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
    cart: {
        items: [{ productId: 'p1', quantity: 2 }],
        deliveryAddress: '12 King St W',
        deliveryLocation: { latitude: 43.6475, longitude: -79.3806, source: 'pin' },
        checkoutRequestId: null,
    },
    auth: { user: { email: 'jane@example.com' } },
};

const run = async (worker, action = { type: 'X' }) => {
    const dispatched = [];
    await runSaga({ dispatch: a => dispatched.push(a), getState: () => state }, worker, action).toPromise();
    return dispatched;
};

const placed = (actions) => actions.find(a => a.type === TYPES.PLACE_ORDER_SUCCESS);
const failure = (actions) => actions.find(a => a.type === TYPES.PLACE_ORDER_FAIL)?.error;
const types = (actions) => actions.map(a => a.type);

// Not placed: no success, cart kept, an error shown.
const expectNotPlaced = (actions, message) => {
    expect(placed(actions)).toBeUndefined();
    expect(types(actions)).not.toContain(TYPES.CLEAR_CART);
    expect(failure(actions)).toEqual(expect.stringContaining(message));
};

beforeEach(() => {
    jest.clearAllMocks();
    orderApi.placeOrderApi.mockResolvedValue('order-1');
    paymentApi.createPaymentIntentApi.mockResolvedValue({ clientSecret: 'pi_secret_1' });
    initPaymentSheet.mockResolvedValue({});
    presentPaymentSheet.mockResolvedValue({});
    paymentApi.confirmPaymentApi.mockResolvedValue({ paid: true });
    mockStripeConfig.STRIPE_KEY = 'pk_test_mock';
});

describe('checkout (placeOrder saga)', () => {
    const placeOrder = findWorker(TYPES.PLACE_ORDER_START);

    it('places the order only after the server confirms the payment', async () => {
        const actions = await run(placeOrder);
        expect(orderApi.placeOrderApi).toHaveBeenCalledWith(
            expect.objectContaining({
                deliveryAddress: '12 King St W',
                deliveryLocation: expect.objectContaining({ latitude: 43.6475, longitude: -79.3806 }),
            }),
        );
        expect(paymentApi.createPaymentIntentApi).toHaveBeenCalledWith('order-1');
        expect(initPaymentSheet).toHaveBeenCalledWith(
            expect.objectContaining({ paymentIntentClientSecret: 'pi_secret_1', merchantDisplayName: 'InstaSupply' }),
        );
        expect(paymentApi.confirmPaymentApi).toHaveBeenCalledWith('order-1');
        expect(types(actions)).toContain(TYPES.CLEAR_CART);
        expect(placed(actions)).toEqual({ type: TYPES.PLACE_ORDER_SUCCESS, data: 'order-1' });
    });

    it('does not place the order when the customer cancels the sheet', async () => {
        presentPaymentSheet.mockResolvedValue({ error: { code: 'Canceled', message: 'Canceled' } });
        const actions = await run(placeOrder);
        expectNotPlaced(actions, 'Payment cancelled. Your order was not placed.');
        expect(paymentApi.confirmPaymentApi).not.toHaveBeenCalled();
    });

    it('does not place the order when the card is declined', async () => {
        presentPaymentSheet.mockResolvedValue({ error: { code: 'Failed', message: 'Your card was declined.' } });
        const actions = await run(placeOrder);
        expectNotPlaced(actions, 'Your card was declined. Your order was not placed.');
    });

    it('does not place the order when the payment server is not set up', async () => {
        paymentApi.createPaymentIntentApi.mockRejectedValue(new Error('Payments are not set up yet.'));
        const actions = await run(placeOrder);
        expectNotPlaced(actions, 'Payments are not set up yet. Your order was not placed.');
    });

    it('does not place the order when the server says it is not paid', async () => {
        paymentApi.confirmPaymentApi.mockResolvedValue({ paid: false, status: 'requires_payment_method' });
        const actions = await run(placeOrder);
        expectNotPlaced(actions, "couldn't confirm your payment");
        expect(paymentApi.confirmPaymentApi).toHaveBeenCalledTimes(1);
    });

    it('retries confirmation while Stripe is still settling, then places it', async () => {
        paymentApi.confirmPaymentApi
            .mockRejectedValueOnce(new Error('network'))
            .mockResolvedValueOnce({ paid: false, status: 'processing' })
            .mockResolvedValueOnce({ paid: true });
        const actions = await run(placeOrder);
        expect(paymentApi.confirmPaymentApi).toHaveBeenCalledTimes(3);
        expect(placed(actions)).toBeDefined();
    });

    it('does not place the order when confirmation never succeeds', async () => {
        paymentApi.confirmPaymentApi.mockRejectedValue(new Error('network'));
        const actions = await run(placeOrder);
        expect(paymentApi.confirmPaymentApi).toHaveBeenCalledTimes(4);
        expectNotPlaced(actions, "couldn't confirm your payment");
    });

    it('confirms an already-paid draft without showing the sheet again', async () => {
        paymentApi.createPaymentIntentApi.mockResolvedValue({ alreadyPaid: true });
        const actions = await run(placeOrder);
        expect(presentPaymentSheet).not.toHaveBeenCalled();
        expect(paymentApi.confirmPaymentApi).toHaveBeenCalledWith('order-1');
        expect(placed(actions)).toBeDefined();
    });

    it('does not create a draft when Stripe is not configured in the app', async () => {
        mockStripeConfig.STRIPE_KEY = null;
        const actions = await run(placeOrder);
        expect(orderApi.placeOrderApi).not.toHaveBeenCalled();
        expectNotPlaced(actions, 'Your order was not placed.');
    });

    it('does not take payment when the order could not be created', async () => {
        orderApi.placeOrderApi.mockRejectedValue({ code: '22023', message: 'Your cart is empty' });
        const actions = await run(placeOrder);
        expect(paymentApi.createPaymentIntentApi).not.toHaveBeenCalled();
        expectNotPlaced(actions, 'Your cart is empty');
    });
});
