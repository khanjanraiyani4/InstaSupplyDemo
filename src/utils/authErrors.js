import { isAuthError } from '@supabase/supabase-js';
import { EMAIL_ALREADY_REGISTERED, PHONE_NOT_SET, PHONE_VERIFICATION_FAILED, PROFILE_NOT_FOUND } from '../api/authApi';

const NETWORK_MESSAGE = 'Unable to reach the server. Check your internet connection.';
const DEFAULT_MESSAGE = 'Something went wrong. Please try again.';

const BY_CODE = {
    invalid_credentials: 'Incorrect email or password.',
    email_not_confirmed: 'Please confirm your email address before logging in.',
    user_already_exists: 'An account with this email already exists.',
    email_exists: 'An account with this email already exists.',
    weak_password: 'Password is too weak. Use at least 8 characters.',
    over_email_send_rate_limit: 'Too many emails sent. Please wait a few minutes and try again.',
    over_request_rate_limit: 'Too many attempts. Please wait a moment and try again.',
    signup_disabled: 'Sign-ups are currently disabled.',
    validation_failed: 'Please check the details you entered.',
    email_address_invalid: 'Please enter a valid email address.',
    // Phone code (sign-in step 2)
    otp_expired: 'That code is wrong or has expired. Check it, or send a new one.',
    over_sms_send_rate_limit: 'Too many codes sent. Please wait a minute and try again.',
    sms_send_failed: "We couldn't text a code to your phone. Please try again.",
    phone_provider_disabled: "Phone codes aren't set up on the server yet.",
    otp_disabled: "Phone codes aren't set up on the server yet.",
};

/** Turns a Supabase / network error into a message that can be shown to the user. */
export const getAuthErrorMessage = (error) => {
    if (error?.message === EMAIL_ALREADY_REGISTERED) {
        return BY_CODE.user_already_exists;
    }
    if (error?.message === PHONE_NOT_SET) {
        return 'Your account has no verified phone number for the sign-in code. Please contact support.';
    }
    if (error?.message === PHONE_VERIFICATION_FAILED) {
        return "We couldn't confirm the code. Please log in again.";
    }
    if (error?.message === PROFILE_NOT_FOUND) {
        return 'Your account profile could not be found. Please contact support.';
    }

    if (isAuthError(error)) {
        if (error.code && BY_CODE[error.code]) {
            return BY_CODE[error.code];
        }
        if (error.name === 'AuthRetryableFetchError' || error.status === 0) {
            return NETWORK_MESSAGE;
        }
        return error.message || DEFAULT_MESSAGE;
    }

    if (/network|fetch/i.test(error?.message ?? '')) {
        return NETWORK_MESSAGE;
    }

    return DEFAULT_MESSAGE;
};
