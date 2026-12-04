import * as TYPES from '../actions/types';

/**
 * Initial state (not persisted: permission can change while the app is closed)
 */
const initialState = {
    status: 'idle', // 'idle' | 'locating' | 'ready' | 'denied' | 'unavailable'
    saved: null, // { address, latitude, longitude } stored on the server
};

const customerLocationReducer = (state = initialState, action) => {
    switch (action.type) {
        case TYPES.CUSTOMER_LOCATION_STATUS:
            return { ...state, status: action.data };

        case TYPES.CUSTOMER_LOCATION_SAVED:
            return { ...state, saved: action.data };

        default:
            return state;
    }
};

export default customerLocationReducer;
