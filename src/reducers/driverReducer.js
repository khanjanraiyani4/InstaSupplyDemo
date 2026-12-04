import * as TYPES from '../actions/types';

/**
 * Initial state
 */
const initialState = {
    loaded: false,
    loading: false,
    error: null, // last action error shown on screen

    isOnline: false,
    togglingOnline: false,

    deliveries: [],
    selectedDeliveryId: null, // delivery shown on the Active tab
    updatingDeliveryId: null, // Picked up / Delivered in flight

    position: null, // { latitude, longitude, accuracy, heading, timestamp }
    locationStatus: 'off', // 'off' | 'tracking' | 'denied' | 'error'

    route: null, // { deliveryId, configured, target, dropoff, route, fetchedAt }

    notice: null, // { deliveryIds } "New delivery assigned" banner
};

// Drop-off coordinates found by the route function, merged into the list so
// both the map and the list show them before the next dashboard reload.
const withDropoff = (deliveries, deliveryId, dropoff) =>
    dropoff
        ? deliveries.map(d =>
              d.id === deliveryId ? { ...d, dropoff: { ...d.dropoff, ...dropoff } } : d,
          )
        : deliveries;

/**
 * Reducer
 */
const driverReducer = (state = initialState, action) => {
    switch (action.type) {
        case TYPES.GET_DRIVER_DASHBOARD_START:
            return { ...state, loading: true };

        case TYPES.GET_DRIVER_DASHBOARD_SUCCESS: {
            const { isOnline, deliveries } = action.data;
            const stillThere = deliveries.some(d => d.id === state.selectedDeliveryId);
            return {
                ...state,
                loaded: true,
                loading: false,
                isOnline,
                deliveries,
                selectedDeliveryId: stillThere ? state.selectedDeliveryId : null,
            };
        }

        case TYPES.GET_DRIVER_DASHBOARD_FAIL:
            return { ...state, loading: false, error: action.error };

        case TYPES.SET_DRIVER_ONLINE_START:
            return { ...state, togglingOnline: true, error: null };

        case TYPES.SET_DRIVER_ONLINE_SUCCESS:
            return { ...state, togglingOnline: false, isOnline: action.data };

        case TYPES.SET_DRIVER_ONLINE_FAIL:
            return { ...state, togglingOnline: false, error: action.error };

        case TYPES.UPDATE_DELIVERY_STATUS_START:
            return { ...state, updatingDeliveryId: action.data.deliveryId, error: null };

        case TYPES.UPDATE_DELIVERY_STATUS_SUCCESS:
            return { ...state, updatingDeliveryId: null };

        case TYPES.UPDATE_DELIVERY_STATUS_FAIL:
            return { ...state, updatingDeliveryId: null, error: action.error };

        case TYPES.SELECT_DELIVERY:
            return { ...state, selectedDeliveryId: action.data };

        case TYPES.DRIVER_POSITION_UPDATE:
            return { ...state, position: action.data };

        case TYPES.DRIVER_LOCATION_STATUS:
            return { ...state, locationStatus: action.data };

        case TYPES.GET_DELIVERY_ROUTE_SUCCESS:
            return {
                ...state,
                route: action.data,
                deliveries: withDropoff(state.deliveries, action.data.deliveryId, action.data.dropoff),
            };

        case TYPES.NEW_DELIVERY_ASSIGNED:
            return { ...state, notice: { deliveryIds: action.data } };

        case TYPES.DISMISS_DRIVER_NOTICE:
            return { ...state, notice: null };

        case TYPES.CLEAR_DRIVER_ERROR:
            return { ...state, error: null };

        case TYPES.DRIVER_SESSION_STOP:
            return initialState;

        default:
            return state;
    }
};

export default driverReducer;
