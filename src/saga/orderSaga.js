import { eventChannel } from 'redux-saga';
import { initPaymentSheet, presentPaymentSheet } from '@stripe/stripe-react-native';
import { all, call, cancelled, delay, fork, put, race, select, take, takeLatest } from 'redux-saga/effects';

import * as orderAction from '../actions/orderAction';
import * as cartAction from '../actions/cartAction';
import * as TYPES from '../actions/types';
import { orderApi } from '../api/orderApi';
import { paymentApi } from '../api/paymentApi';
import { driverApi } from '../api/driverApi';
import { LIVE_DELIVERY_STATUSES } from '../utils/orderStatus';
import { STRIPE_KEY, STRIPE_MERCHANT_NAME } from '../utils/stripeConfig';
import { getApiErrorMessage } from '../utils/apiErrors';
import { uuidv4 } from '../utils/uuid';

// ── Stripe payment ───────────────────────────────────────────────────────────
const NOT_PLACED = 'Your order was not placed.';
const CONFIRM_ATTEMPTS = 4;
const CONFIRM_RETRY_MS = 1500;

/**
 * Shows the Stripe payment sheet for an order.
 * Resolves to { status: 'succeeded' | 'canceled' | 'failed', error? }.
 * 'succeeded' only means the sheet finished; confirmPaid() checks it on the server.
 */
function* payWithStripe(orderId) {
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

/**
 * Asks the server to verify the payment with Stripe and mark the order paid.
 * Retries briefly (network blips, Stripe still settling). true = paid.
 */
function* confirmPaid(orderId) {
    for (let attempt = 1; attempt <= CONFIRM_ATTEMPTS; attempt++) {
        try {
            const result = yield call(paymentApi.confirmPaymentApi, orderId);
            if (result?.paid) return true;
            // Declined / not paid at all: retrying won't change that.
            if (!['succeeded', 'processing'].includes(result?.status)) return false;
        } catch (error) {
            if (__DEV__) console.log('[payment] confirm failed', error);
        }
        if (attempt < CONFIRM_ATTEMPTS) yield delay(CONFIRM_RETRY_MS);
    }
    return false;
}

// ── Checkout ─────────────────────────────────────────────────────────────────
// An order counts as placed ONLY after the server has confirmed the payment.
// Until then it is an unpaid draft: hidden from the order list, the cart is
// kept, and paying again for the same cart reuses the same draft and the same
// Stripe payment (so it can't be charged twice).
function* placeOrder() {
    try {
        if (!STRIPE_KEY) {
            yield put(orderAction.placeOrderFailure(`Card payments are not set up in this build. ${NOT_PLACED}`));
            return;
        }

        const { items, deliveryAddress, deliveryLocation, checkoutRequestId } = yield select(state => state.cart);

        // One idempotency key per checkout attempt of this exact cart: a retry
        // returns the same draft order instead of creating a new one.
        let requestId = checkoutRequestId;
        if (!requestId) {
            requestId = uuidv4();
            yield put(cartAction.setCheckoutRequestId(requestId));
        }

        // Draft order (status: pending) with server-side prices and total.
        const orderId = yield call(orderApi.placeOrderApi, { items, deliveryAddress, deliveryLocation, requestId });

        const payment = yield call(payWithStripe, orderId);
        if (payment.status === 'canceled') {
            yield put(orderAction.placeOrderFailure(`Payment cancelled. ${NOT_PLACED} Your cart is saved.`));
            return;
        }
        if (payment.status !== 'succeeded') {
            yield put(orderAction.placeOrderFailure(`${payment.error || 'Payment failed.'} ${NOT_PLACED}`));
            return;
        }

        const paid = yield call(confirmPaid, orderId);
        if (!paid) {
            yield put(
                orderAction.placeOrderFailure(
                    "We couldn't confirm your payment, so the order was not placed. " +
                        "Tap Pay again to retry — you won't be charged twice for this cart.",
                ),
            );
            return;
        }

        // Payment verified → the order is placed.
        yield put(cartAction.clearCart());
        yield put(orderAction.placeOrderSuccess(orderId));
        yield put(orderAction.getOrdersStart());
    } catch (error) {
        if (__DEV__) console.log('[order] placeOrder failed', error);
        yield put(orderAction.placeOrderFailure(getApiErrorMessage(error)));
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

// ── Cancel order ─────────────────────────────────────────────────────────────
// The server decides whether it can still be cancelled (before pickup) and
// refunds a paid order. Retrying is safe: it never refunds twice.
const CANCEL_MESSAGES = {
    TOO_LATE_TO_CANCEL: 'Your driver has already picked up this order, so it can no longer be cancelled.',
    NOT_CANCELLABLE: 'This order can no longer be cancelled.',
    ORDER_NOT_FOUND: 'This order could not be found.',
};

function* cancelOrder(action) {
    const orderId = action?.data;
    try {
        const result = yield call(paymentApi.cancelOrderApi, orderId);
        if (!result?.cancelled) throw new Error('CANCEL_FAILED');
        yield put(orderAction.cancelOrderSuccess({ orderId, refund: result.refund }));
        yield put(orderAction.getOrdersStart());
    } catch (error) {
        if (__DEV__) console.log('[order] cancelOrder failed', error);
        const message =
            CANCEL_MESSAGES[error?.code] ??
            (/network|fetch/i.test(error?.message ?? '')
                ? getApiErrorMessage(error)
                : "We couldn't cancel your order. Please try again.");
        yield put(orderAction.cancelOrderFailure(message));
        // Show the real state (e.g. the driver just picked it up).
        if (error?.code === 'TOO_LATE_TO_CANCEL') yield put(orderAction.getOrderDetailStart(orderId));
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

// Route + ETA for the customer while the delivery is live. Stops with
// trackOrder (forked child). Refreshed every 45 s, and sooner when the driver
// leaves the route or the delivery moves from pickup to drop-off — but never
// more often than every 10 s (each call is a paid Routes API request).
// Slower retry when routing isn't configured.
const ROUTE_REFRESH_MS = 45000;
const ROUTE_MIN_GAP_MS = 10000;
const ROUTE_NOT_CONFIGURED_RETRY_MS = 5 * 60000;

function* pollOrderRoute() {
    yield delay(1500); // let the order detail load first
    while (true) {
        let wait = ROUTE_REFRESH_MS;
        const delivery = yield select(state => state.order.detail?.delivery);
        const fetchedAt = Date.now();
        if (delivery?.id && LIVE_DELIVERY_STATUSES.includes(delivery.status)) {
            try {
                const result = yield call(driverApi.getRouteApi, delivery.id);
                if (result?.configured === false) wait = ROUTE_NOT_CONFIGURED_RETRY_MS;
                yield put(orderAction.orderRouteSuccess({ deliveryId: delivery.id, ...result, fetchedAt }));
            } catch (error) {
                if (__DEV__) console.log('[order] route failed', error);
            }
        }
        if (wait === ROUTE_NOT_CONFIGURED_RETRY_MS) {
            yield delay(wait);
            continue;
        }

        const status = delivery?.status;
        yield race({
            timer: delay(wait),
            offRoute: take(TYPES.ORDER_ROUTE_REFRESH),
            statusChange: take(
                a => a.type === TYPES.DELIVERY_REALTIME_UPDATE && a.data?.status && a.data.status !== status,
            ),
        });
        const since = Date.now() - fetchedAt;
        if (since < ROUTE_MIN_GAP_MS) yield delay(ROUTE_MIN_GAP_MS - since);
    }
}

function* trackOrder(orderId) {
    yield put(orderAction.getOrderDetailStart(orderId));
    yield fork(pollOrderRoute);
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
        takeLatest(TYPES.GET_ORDERS_START, getOrders),
        takeLatest(TYPES.GET_ORDER_DETAIL_START, getOrderDetail),
        takeLatest(TYPES.CANCEL_ORDER_START, cancelOrder),
        fork(watchOrderTracking),
    ]);
}

export default orderSaga;
