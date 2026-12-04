const NETWORK_MESSAGE = 'Unable to reach the server. Check your internet connection.';
const DEFAULT_MESSAGE = 'Something went wrong. Please try again.';

// Codes raised on purpose by our database functions (e.g. place_order) with
// messages written for customers.
const USER_FACING_CODES = ['22023', '42501'];

/** Turns a Supabase (PostgREST) / network error into a user-facing message. */
export const getApiErrorMessage = (error) => {
    if (!error) return DEFAULT_MESSAGE;

    if (USER_FACING_CODES.includes(error.code) && error.message) {
        return error.message;
    }
    if (error.message === 'ORDER_NOT_FOUND') {
        return 'This order could not be found.';
    }
    if (/network|fetch|failed to fetch/i.test(error.message ?? '')) {
        return NETWORK_MESSAGE;
    }
    return DEFAULT_MESSAGE;
};
