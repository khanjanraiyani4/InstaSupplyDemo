import * as TYPES from './types';

// ── Place order (checkout) ──
export const placeOrderStart = () => {
    return { type: TYPES.PLACE_ORDER_START };
};

// Dispatched only after the server has confirmed the payment.
export function placeOrderSuccess(orderId) {
    return { type: TYPES.PLACE_ORDER_SUCCESS, data: orderId };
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

// ── Cancel order (server refunds a paid order) ──
export const cancelOrderStart = (orderId) => {
    return { type: TYPES.CANCEL_ORDER_START, data: orderId };
};

// data: { orderId, refund: { status, amount } }
export function cancelOrderSuccess(data) {
    return { type: TYPES.CANCEL_ORDER_SUCCESS, data };
}

export function cancelOrderFailure(error) {
    return { type: TYPES.CANCEL_ORDER_FAIL, error };
}

export const clearCancelError = () => {
    return { type: TYPES.CLEAR_CANCEL_ERROR };
};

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

// Route + ETA for the tracked order's delivery (delivery-route function).
// data: { deliveryId, configured, target, dropoff, route, fetchedAt }
export function orderRouteSuccess(data) {
    return { type: TYPES.ORDER_ROUTE_SUCCESS, data };
}

// Fetch the route now (driver left the current one).
export function refreshOrderRoute() {
    return { type: TYPES.ORDER_ROUTE_REFRESH };
}
