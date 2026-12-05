import * as TYPES from '../actions/types';

// A tapped notification waiting for the customer / driver tabs to open it.
const initialState = {
    pendingOpen: null, // { kind, role, order_id, delivery_id }
};

const notificationReducer = (state = initialState, action) => {
    switch (action.type) {
        case TYPES.NOTIFICATION_OPENED:
            return { ...state, pendingOpen: action.data ?? null };
        case TYPES.NOTIFICATION_HANDLED:
            return { ...state, pendingOpen: null };
        default:
            return state;
    }
};

export default notificationReducer;
