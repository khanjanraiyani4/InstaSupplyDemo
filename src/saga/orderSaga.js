import { eventChannel } from 'redux-saga';
import { initPaymentSheet, presentPaymentSheet } from '@stripe/stripe-react-native';
import { all, call, cancelled, fork, put, race, select, take, takeLatest } from 'redux-saga/effects';

import * as orderAction from '../actions/orderAction';
import * as cartAction from '../actions/cartAction';
import * as TYPES from '../actions/types';
import { orderApi } from '../api/orderApi';
import { paymentApi } from '../api/paymentApi';
import { STRIPE_KEY, STRIPE_MERCHANT_NAME } from '../utils/stripeConfig';
import { getApiErrorMessage } from '../utils/apiErrors';
import { uuidv4 } from '../utils/uuid';

// ── Stripe payment ───────────────────────────────────────────────────────────
/**
 * Shows the Stripe payment sheet for an order.
 * Resolves to { status: 'succeeded' | 'canceled' | 'failed', error? }.
 * 'succeeded' means the card was accepted; the order itself is marked paid by
 * the stripe-webhook function on the server, which the app sees via Realtime.
 */
function* payWithStripe(orderId) {
    if (!STRIPE_KEY) {
        return { status: 'failed', error: 'Card payments are not set up in this build.' };
    }
    try {
        const intent = yield call(paymentApi.createPaymentIntentApi, orderId);
        if (intent?.alreadyPaid) {
            return { status: 'succeeded' };
        }

        const email = yield select(state => state.auth.user?.email);
        const { error: initError } = yield call(initPaymentSheet, {
            merchantDisplayName: STRIPE_MERCHANT_NAME,
            paymentIntentClientSecret: intent.clientSecret,
            defaultBillingDetails: email ? { email } : undefined,
            allowsDelayedPaymentMethods: false,
        });
        if (initError) {
            if (__DEV__) console.log('[payment] initPaymentSheet failed', initError);
            return { status: 'failed', error: initError.message };
        }

        const { error: sheetError } = yield call(presentPaymentSheet);
        if (sheetError) {
            if (sheetError.code === 'Canceled') return { status: 'canceled' };
            return { status: 'failed', error: sheetError.message };
        }
        return { status: 'succeeded' };
    } catch (error) {
        if (__DEV__) console.log('[payment] failed', error);
        return { status: 'failed', error: error?.message || 'Payment could not be started.' };
    }
}

// ── Checkout ─────────────────────────────────────────────────────────────────
function* placeOrder() {
    try {
        const { items, deliveryAddress, checkoutRequestId } = yield select(state => state.cart);

        // One idempotency key per checkout attempt of this exact cart: a retry
        // after a lost response returns the same order instead of a new one.
        let requestId = checkoutRequestId;
        if (!requestId) {
            requestId = uuidv4();
            yield put(cartAction.setCheckoutRequestId(requestId));
        }

        const orderId = yield call(orderApi.placeOrderApi, { items, deliveryAddress, requestId });

        // The order exists now (status: pending). Take payment; if the customer
        // cancels or the card fails, the order stays unpaid and can be paid
        // later from its order screen ("Pay now").
        const payment = yield call(payWithStripe, orderId);

        yield put(cartAction.clearCart());
        yield put(orderAction.placeOrderSuccess(orderId, payment));
        yield put(orderAction.getOrdersStart());
    } catch (error) {
        if (__DEV__) console.log('[order] placeOrder failed', error);
        yield put(orderAction.placeOrderFailure(getApiErrorMessage(error)));
    }
}

// ── Pay for an existing unpaid order ─────────────────────────────────────────
function* payOrder(action) {
    const orderId = action?.data;
    const payment = yield call(payWithStripe, orderId);
    if (payment.status === 'failed') {
        yield put(orderAction.payOrderFailure(orderId, payment.error));
    } else {
        yield put(orderAction.payOrderSuccess({ orderId, status: payment.status }));
    }
}

// ── Order history ────────────────────────────────────────────────────────────
function* getOrders() {
    try {
        const orders = yield call(orderApi.getOrdersApi);
        yield put(orderAction.getOrdersSuccess(orders));
    } catch (error) {
        if (__DEV__) console.log('[order] getOrders failed', error);
        yield put(orderAction.getOrdersFailure(getApiErrorMessage(error)));
    }
}

function* getOrderDetail(action) {
    try {
        const detail = yield call(orderApi.getOrderDetailApi, action?.data);
        yield put(orderAction.getOrderDetailSuccess(detail));
    } catch (error) {
        if (__DEV__) console.log('[order] getOrderDetail failed', error);
        yield put(orderAction.getOrderDetailFailure(getApiErrorMessage(error)));
    }
}

// ── Live tracking ────────────────────────────────────────────────────────────
function createOrderChannel(orderId) {
    return eventChannel(emit => {
        const unsubscribe = orderApi.subscribeToOrderApi(orderId, {
            onOrder: order => emit(orderAction.orderRealtimeUpdate(order)),
            onDelivery: delivery => emit(orderAction.deliveryRealtimeUpdate(delivery)),
            onDriverLocation: loc => emit(orderAction.driverLocationUpdate(loc)),
        });
        return unsubscribe;
    });
}

function* trackOrder(orderId) {
    yield put(orderAction.getOrderDetailStart(orderId));
    const channel = yield call(createOrderChannel, orderId);
    try {
        while (true) {
            const update = yield take(channel);
            yield put(update);

            // A newly assigned driver: reload so the first location shows up.
            if (update.type === TYPES.DELIVERY_REALTIME_UPDATE) {
                const current = yield select(state => state.order.detail?.driverLocation);
                if (!current && update.data.driver_id) {
                    yield put(orderAction.getOrderDetailStart(orderId));
                }
            }
        }
    } finally {
        if (yield cancelled()) {
            channel.close();
        }
    }
}

function* watchOrderTracking() {
    let next = yield take(TYPES.START_ORDER_TRACKING);
    while (true) {
        // Runs until the tracking screen closes, the user logs out, or another
        // order is opened (in which case that one is tracked next).
        const { stop } = yield race({
            track: call(trackOrder, next.data),
            stop: take([TYPES.STOP_ORDER_TRACKING, TYPES.START_ORDER_TRACKING, TYPES.LOGOUT]),
        });
        next =
            stop?.type === TYPES.START_ORDER_TRACKING
                ? stop
                : yield take(TYPES.START_ORDER_TRACKING);
    }
}

function* orderSaga() {
    yield all([
        takeLatest(TYPES.PLACE_ORDER_START, placeOrder),
        takeLatest(TYPES.PAY_ORDER_START, payOrder),
        takeLatest(TYPES.GET_ORDERS_START, getOrders),
        takeLatest(TYPES.GET_ORDER_DETAIL_START, getOrderDetail),
        fork(watchOrderTracking),
    ]);
}

export default orderSaga;
