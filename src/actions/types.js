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
