import { combineReducers } from 'redux';

import homeReducer from './homeReducer';

const rootReducer = combineReducers({
    home: homeReducer,
});

export default (state, action) => {
    // On logout, wipe every reducer back to its initial state so no user data survives.
    if (action.type === 'LOGOUT') {
        state = undefined;
    }
    return rootReducer(state, action);
};
