import * as TYPES from '../actions/types';

/**
 * Initial state
 *
 * Only what the UI needs. Tokens stay inside the Supabase client (MMKV) and
 * never enter Redux.
 */
const initialState = {
    user: null, // { id, email }
    profile: null, // row from `profiles` (full_name, phone, role, driver_status, ...)
    isAuthenticated: false,
    isRestoring: true, // true until the stored session is checked at launch
    loading: false,
    error: null,
    message: null, // success notice, e.g. "check your email"
};

/**
 * Reducer
 */
const authReducer = (state = initialState, action) => {
    switch (action.type) {
        case TYPES.RESTORE_SESSION_START:
            return { ...state, isRestoring: true };

        case TYPES.GET_LOGIN_START:
        case TYPES.GET_SIGNUP_START:
        case TYPES.FORGOT_PASSWORD_START:
            return { ...state, loading: true, error: null, message: null };

        case TYPES.RESTORE_SESSION_SUCCESS:
        case TYPES.GET_LOGIN_SUCCESS:
        case TYPES.GET_SIGNUP_SUCCESS:
            return {
                ...state,
                user: action.data?.user ?? null,
                profile: action.data?.profile ?? null,
                isAuthenticated: true,
                isRestoring: false,
                loading: false,
                error: null,
            };

        case TYPES.RESTORE_SESSION_FAIL:
            return { ...state, isRestoring: false };

        case TYPES.GET_LOGIN_FAIL:
        case TYPES.GET_SIGNUP_FAIL:
        case TYPES.FORGOT_PASSWORD_FAIL:
            return { ...state, loading: false, error: action.error ?? null };

        case TYPES.GET_SIGNUP_CONFIRM_EMAIL:
        case TYPES.FORGOT_PASSWORD_SUCCESS:
            return { ...state, loading: false, message: action.message ?? null };

        case TYPES.CLEAR_AUTH_STATUS:
            return { ...state, error: null, message: null };

        default:
            return state;
    }
};

export default authReducer;
