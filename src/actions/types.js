export const GET_DEMO_START = 'GET_DEMO_START';
export const GET_DEMO_SUCCESS = 'GET_DEMO_SUCCESS';
export const GET_DEMO_FAIL = 'GET_DEMO_FAIL';

// ── Products ──
export const GET_PRODUCTS_START = 'GET_PRODUCTS_START';
export const GET_PRODUCTS_SUCCESS = 'GET_PRODUCTS_SUCCESS';
export const GET_PRODUCTS_FAIL = 'GET_PRODUCTS_FAIL';

// ── Auth: session restore at app launch ──
export const RESTORE_SESSION_START = 'RESTORE_SESSION_START';
export const RESTORE_SESSION_SUCCESS = 'RESTORE_SESSION_SUCCESS';
export const RESTORE_SESSION_FAIL = 'RESTORE_SESSION_FAIL';

// ── Auth: login ──
export const GET_LOGIN_START = 'GET_LOGIN_START';
export const GET_LOGIN_SUCCESS = 'GET_LOGIN_SUCCESS';
export const GET_LOGIN_FAIL = 'GET_LOGIN_FAIL';

// ── Auth: signup (customers only) ──
export const GET_SIGNUP_START = 'GET_SIGNUP_START';
export const GET_SIGNUP_SUCCESS = 'GET_SIGNUP_SUCCESS';
// Signed up, but email confirmation is required before a session exists.
export const GET_SIGNUP_CONFIRM_EMAIL = 'GET_SIGNUP_CONFIRM_EMAIL';
export const GET_SIGNUP_FAIL = 'GET_SIGNUP_FAIL';

// ── Auth: forgot password ──
export const FORGOT_PASSWORD_START = 'FORGOT_PASSWORD_START';
export const FORGOT_PASSWORD_SUCCESS = 'FORGOT_PASSWORD_SUCCESS';
export const FORGOT_PASSWORD_FAIL = 'FORGOT_PASSWORD_FAIL';

// Clears the auth error / success message (e.g. when an auth screen opens).
export const CLEAR_AUTH_STATUS = 'CLEAR_AUTH_STATUS';

// Logout request (handled by authSaga) → LOGOUT wipes every reducer.
export const LOGOUT_START = 'LOGOUT_START';
export const LOGOUT = 'LOGOUT';

// ── Cart (client-side; prices are re-checked by the server on checkout) ──
export const ADD_TO_CART = 'ADD_TO_CART';
export const INCREMENT_CART_ITEM = 'INCREMENT_CART_ITEM';
export const DECREMENT_CART_ITEM = 'DECREMENT_CART_ITEM';
export const REMOVE_FROM_CART = 'REMOVE_FROM_CART';
export const CLEAR_CART = 'CLEAR_CART';
export const SET_DELIVERY_ADDRESS = 'SET_DELIVERY_ADDRESS';
// Idempotency key for the checkout in progress (one order per key).
export const SET_CHECKOUT_REQUEST_ID = 'SET_CHECKOUT_REQUEST_ID';

// ── Orders ──
export const PLACE_ORDER_START = 'PLACE_ORDER_START';
export const PLACE_ORDER_SUCCESS = 'PLACE_ORDER_SUCCESS';
export const PLACE_ORDER_FAIL = 'PLACE_ORDER_FAIL';
export const CLEAR_PLACED_ORDER = 'CLEAR_PLACED_ORDER';
export const CLEAR_PLACE_ERROR = 'CLEAR_PLACE_ERROR';

export const GET_ORDERS_START = 'GET_ORDERS_START';
export const GET_ORDERS_SUCCESS = 'GET_ORDERS_SUCCESS';
export const GET_ORDERS_FAIL = 'GET_ORDERS_FAIL';

export const GET_ORDER_DETAIL_START = 'GET_ORDER_DETAIL_START';
export const GET_ORDER_DETAIL_SUCCESS = 'GET_ORDER_DETAIL_SUCCESS';
export const GET_ORDER_DETAIL_FAIL = 'GET_ORDER_DETAIL_FAIL';

// ── Live order tracking (Supabase Realtime) ──
export const START_ORDER_TRACKING = 'START_ORDER_TRACKING';
export const STOP_ORDER_TRACKING = 'STOP_ORDER_TRACKING';
export const ORDER_REALTIME_UPDATE = 'ORDER_REALTIME_UPDATE';
export const DELIVERY_REALTIME_UPDATE = 'DELIVERY_REALTIME_UPDATE';
export const DRIVER_LOCATION_UPDATE = 'DRIVER_LOCATION_UPDATE';

// ── Payments (Stripe) ──
// Pay for an existing unpaid order (e.g. "Pay now" on the order screen).
export const PAY_ORDER_START = 'PAY_ORDER_START';
export const PAY_ORDER_SUCCESS = 'PAY_ORDER_SUCCESS';
export const PAY_ORDER_FAIL = 'PAY_ORDER_FAIL';
export const CLEAR_PAYMENT_STATUS = 'CLEAR_PAYMENT_STATUS';
