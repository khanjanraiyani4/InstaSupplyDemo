import * as TYPES from '../actions/types';

/**
 * Driver app preferences (Profile → Settings / Notifications).
 * Persisted on the device via redux-persist.
 */
const initialState = {
    newDeliveryAlerts: true, // in-app banner when a delivery is assigned
    vibrate: true, // vibrate with that banner
};

const driverSettingsReducer = (state = initialState, action) => {
    switch (action.type) {
        case TYPES.SET_DRIVER_SETTING:
            if (!(action.data.key in initialState)) return state;
            return { ...state, [action.data.key]: !!action.data.value };

        default:
            return state;
    }
};

export default driverSettingsReducer;
