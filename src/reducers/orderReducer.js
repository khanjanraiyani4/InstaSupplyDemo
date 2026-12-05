import * as TYPES from '../actions/types';

/**
 * Initial state
 */
const initialState = {
    orders: [],
    ordersLoading: false,
    ordersError: null,

    placing: false,
    placeError: null,
    lastPlacedOrderId: null, // set only once the payment is confirmed

    // Order open in the tracking screen.
    detail: null, // { order, items, delivery, driverLocation }
    detailLoading: false,
    detailError: null,

    cancelling: false,
    cancelError: null,
};

// Merge a realtime row into the order list (if present).
const patchOrderList = (orders, order) =>
    orders.map(o => (o.id === order.id ? { ...o, ...order } : o));

/**
 * Reducer
 */
const orderReducer = (state = initialState, action) => {
    switch (action.type) {
        case TYPES.PLACE_ORDER_START:
            return { ...state, placing: true, placeError: null };

        case TYPES.PLACE_ORDER_SUCCESS:
            return { ...state, placing: false, lastPlacedOrderId: action.data };

        case TYPES.PLACE_ORDER_FAIL:
            return { ...state, placing: false, placeError: action.error };

        case TYPES.CLEAR_PLACED_ORDER:
            return { ...state, lastPlacedOrderId: null, placeError: null };

        case TYPES.CLEAR_PLACE_ERROR:
            return { ...state, placeError: null };

        case TYPES.GET_ORDERS_START:
            return { ...state, ordersLoading: true, ordersError: null };

        case TYPES.GET_ORDERS_SUCCESS:
            return { ...state, ordersLoading: false, orders: action.data };

        case TYPES.GET_ORDERS_FAIL:
            return { ...state, ordersLoading: false, ordersError: action.error };

        case TYPES.GET_ORDER_DETAIL_START:
            return {
                ...state,
                detailLoading: true,
                detailError: null,
                // Drop a different order's data so it never flashes on screen.
                detail: state.detail?.order?.id === action.data ? state.detail : null,
            };

        case TYPES.GET_ORDER_DETAIL_SUCCESS:
            return { ...state, detailLoading: false, detail: action.data };

        case TYPES.GET_ORDER_DETAIL_FAIL:
            return { ...state, detailLoading: false, detailError: action.error };

        case TYPES.CANCEL_ORDER_START:
            return { ...state, cancelling: true, cancelError: null };

        case TYPES.CANCEL_ORDER_SUCCESS: {
            const { orderId, refund } = action.data;
            const cancelled = { id: orderId, status: 'cancelled' };
            const detail =
                state.detail?.order?.id === orderId
                    ? {
                          ...state.detail,
                          order: { ...state.detail.order, ...cancelled },
                          payment: state.detail.payment
                              ? {
                                    ...state.detail.payment,
                                    refund_status: refund?.status === 'not_required' ? null : refund?.status,
                                    status: refund?.status === 'succeeded' ? 'refunded' : state.detail.payment.status,
                                }
                              : state.detail.payment,
                      }
                    : state.detail;
            return { ...state, cancelling: false, detail, orders: patchOrderList(state.orders, cancelled) };
        }

        case TYPES.CANCEL_ORDER_FAIL:
            return { ...state, cancelling: false, cancelError: action.error };

        case TYPES.CLEAR_CANCEL_ERROR:
            return { ...state, cancelError: null };

        case TYPES.ORDER_REALTIME_UPDATE: {
            const order = action.data;
            const detail =
                state.detail?.order?.id === order.id
                    ? { ...state.detail, order: { ...state.detail.order, ...order } }
                    : state.detail;
            return { ...state, detail, orders: patchOrderList(state.orders, order) };
        }

        case TYPES.DELIVERY_REALTIME_UPDATE: {
            const delivery = action.data;
            if (state.detail?.order?.id !== delivery.order_id) return state;
            return { ...state, detail: { ...state.detail, delivery } };
        }

        case TYPES.DRIVER_LOCATION_UPDATE: {
            const loc = action.data;
            if (!state.detail || state.detail.delivery?.driver_id !== loc.driver_id) return state;
            return { ...state, detail: { ...state.detail, driverLocation: loc } };
        }

        case TYPES.ORDER_ROUTE_SUCCESS: {
            const { deliveryId, dropoff } = action.data;
            if (state.detail?.delivery?.id !== deliveryId) return state;
            const delivery = dropoff
                ? { ...state.detail.delivery, dropoff_latitude: dropoff.latitude, dropoff_longitude: dropoff.longitude }
                : state.detail.delivery;
            return { ...state, detail: { ...state.detail, delivery, route: action.data } };
        }

        case TYPES.STOP_ORDER_TRACKING:
            return { ...state, detailError: null, cancelError: null };

        default:
            return state;
    }
};

export default orderReducer;
