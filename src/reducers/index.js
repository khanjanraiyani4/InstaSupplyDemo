import { combineReducers } from 'redux';

import homeReducer from './homeReducer';
import authReducer from './authReducer';
import cartReducer from './cartReducer';
import orderReducer from './orderReducer';
import driverReducer from './driverReducer';
import driverSettingsReducer from './driverSettingsReducer';
import customerLocationReducer from './customerLocationReducer';
import notificationReducer from './notificationReducer';

const rootReducer = combineReducers({
    home: homeReducer,
    auth: authReducer,
    cart: cartReducer,
    order: orderReducer,
    driver: driverReducer,
    driverSettings: driverSettingsReducer,
    customerLocation: customerLocationReducer,
    notification: notificationReducer,
});

export default (state, action) => {
    // On logout, wipe every reducer back to its initial state so no user data
    // (cart, orders) survives. Auth restarts as "already restored".
    if (action.type === 'LOGOUT') {
        const reset = rootReducer(undefined, action);
        return { ...reset, auth: { ...reset.auth, isRestoring: false } };
    }
    return rootReducer(state, action);
};
