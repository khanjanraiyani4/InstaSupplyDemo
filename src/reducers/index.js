import { combineReducers } from 'redux';

import homeReducer from './homeReducer';
import authReducer from './authReducer';

const rootReducer = combineReducers({
    home: homeReducer,
    auth: authReducer,
});

export default (state, action) => {
    // On logout, wipe every reducer back to its initial state so no user data
    // survives. Auth restarts as "already restored" — there is nothing to restore.
    if (action.type === 'LOGOUT') {
        const reset = rootReducer(undefined, action);
        return { ...reset, auth: { ...reset.auth, isRestoring: false } };
    }
    return rootReducer(state, action);
};
