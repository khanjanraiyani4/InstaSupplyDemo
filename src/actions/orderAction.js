import * as TYPES from './types';

// ── Place order (checkout) ──
export const placeOrderStart = () => {
    return { type: TYPES.PLACE_ORDER_START };
};

// payment: { status: 'succeeded' | 'canceled' | 'failed', error? }
export function placeOrderSuccess(orderId, payment) {
    return { type: TYPES.PLACE_ORDER_SUCCESS, data: orderId, payment };
}

export function placeOrderFailure(error) {
    return { type: TYPES.PLACE_ORDER_FAIL, error };
}

export const clearPlacedOrder = () => {
    return { type: TYPES.CLEAR_PLACED_ORDER };
};

export const clearPlaceError = () => {
    return { type: TYPES.CLEAR_PLACE_ERROR };
};

// ── Pay for an existing order (Stripe payment sheet) ──
export const payOrderStart = (orderId) => {
    return { type: TYPES.PAY_ORDER_START, data: orderId };
};

// result: { orderId, status: 'succeeded' | 'canceled' }
export function payOrderSuccess(result) {
    return { type: TYPES.PAY_ORDER_SUCCESS, data: result };
}

export function payOrderFailure(orderId, error) {
    return { type: TYPES.PAY_ORDER_FAIL, data: orderId, error };
}

export const clearPaymentStatus = () => {
    return { type: TYPES.CLEAR_PAYMENT_STATUS };
};

// ── Order history ──
export const getOrdersStart = () => {
    return { type: TYPES.GET_ORDERS_START };
};

export function getOrdersSuccess(data) {
    return { type: TYPES.GET_ORDERS_SUCCESS, data };
}

export function getOrdersFailure(error) {
    return { type: TYPES.GET_ORDERS_FAIL, error };
}

// ── Order detail ──
export const getOrderDetailStart = (orderId) => {
    return { type: TYPES.GET_ORDER_DETAIL_START, data: orderId };
};

export function getOrderDetailSuccess(data) {
    return { type: TYPES.GET_ORDER_DETAIL_SUCCESS, data };
}

export function getOrderDetailFailure(error) {
    return { type: TYPES.GET_ORDER_DETAIL_FAIL, error };
}

// ── Live tracking ──
export const startOrderTracking = (orderId) => {
    return { type: TYPES.START_ORDER_TRACKING, data: orderId };
};

export const stopOrderTracking = () => {
    return { type: TYPES.STOP_ORDER_TRACKING };
};

export function orderRealtimeUpdate(order) {
    return { type: TYPES.ORDER_REALTIME_UPDATE, data: order };
}

export function deliveryRealtimeUpdate(delivery) {
    return { type: TYPES.DELIVERY_REALTIME_UPDATE, data: delivery };
}

export function driverLocationUpdate(location) {
    return { type: TYPES.DRIVER_LOCATION_UPDATE, data: location };
}
