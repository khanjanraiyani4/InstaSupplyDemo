import { eventChannel } from 'redux-saga';
import { all, call, cancelled, fork, put, race, select, take, takeLatest } from 'redux-saga/effects';

import * as orderAction from '../actions/orderAction';
import * as cartAction from '../actions/cartAction';
import * as TYPES from '../actions/types';
import { orderApi } from '../api/orderApi';
import { getApiErrorMessage } from '../utils/apiErrors';
import { uuidv4 } from '../utils/uuid';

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

        yield put(orderAction.placeOrderSuccess(orderId));
        yield put(cartAction.clearCart());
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
        takeLatest(TYPES.GET_ORDERS_START, getOrders),
        takeLatest(TYPES.GET_ORDER_DETAIL_START, getOrderDetail),
        fork(watchOrderTracking),
    ]);
}

export default orderSaga;
