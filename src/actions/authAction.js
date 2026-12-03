import * as TYPES from './types';

// ── Session restore (app launch) ──
export const restoreSessionStart = () => {
    return { type: TYPES.RESTORE_SESSION_START };
};

export function restoreSessionSuccess(data) {
    return { type: TYPES.RESTORE_SESSION_SUCCESS, data };
}

export function restoreSessionFailure() {
    return { type: TYPES.RESTORE_SESSION_FAIL };
}

// ── Login ──
export const getLoginStart = (data) => {
    return { type: TYPES.GET_LOGIN_START, data };
};

export function getLoginSuccess(data) {
    return { type: TYPES.GET_LOGIN_SUCCESS, data };
}

export function getLoginFailure(error) {
    return { type: TYPES.GET_LOGIN_FAIL, error };
}

// ── Signup ──
export const getSignupStart = (data) => {
    return { type: TYPES.GET_SIGNUP_START, data };
};

export function getSignupSuccess(data) {
    return { type: TYPES.GET_SIGNUP_SUCCESS, data };
}

export function getSignupConfirmEmail(message) {
    return { type: TYPES.GET_SIGNUP_CONFIRM_EMAIL, message };
}

export function getSignupFailure(error) {
    return { type: TYPES.GET_SIGNUP_FAIL, error };
}

// ── Forgot password ──
export const forgotPasswordStart = (data) => {
    return { type: TYPES.FORGOT_PASSWORD_START, data };
};

export function forgotPasswordSuccess(message) {
    return { type: TYPES.FORGOT_PASSWORD_SUCCESS, message };
}

export function forgotPasswordFailure(error) {
    return { type: TYPES.FORGOT_PASSWORD_FAIL, error };
}

// ── Misc ──
export const clearAuthStatus = () => {
    return { type: TYPES.CLEAR_AUTH_STATUS };
};

export const logoutStart = () => {
    return { type: TYPES.LOGOUT_START };
};

export const logout = () => {
    return { type: TYPES.LOGOUT };
};
