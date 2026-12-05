/**
 * fetch that retries ONCE when the connection drops before a response arrives.
 *
 * Why: some networks (IPv6-only / NAT64 mobile hotspots) silently drop idle
 * QUIC/TCP connections after ~1-2 minutes. iOS then sends the next request on
 * the dead pooled connection and it fails with NSURLError -1005 ("The network
 * connection was lost"), which React Native surfaces as
 * `TypeError: Network request failed`. A second attempt opens a fresh
 * connection and succeeds.
 *
 * Only requests that are safe to repeat are retried, because a dropped
 * connection doesn't prove the server never received the first attempt:
 *   - GET / HEAD (reads)
 *   - POST /auth/v1/token (password login and session refresh)
 * Writes such as placing or cancelling an order, RPCs, signup and sending SMS
 * codes are NOT retried, so they can never be applied twice.
 */

const RETRY_DELAY_MS = 300;
const SAFE_METHODS = ['GET', 'HEAD'];
const SAFE_POST_PATHS = ['/auth/v1/token'];

const requestUrl = (input) => (typeof input === 'string' ? input : input?.url ?? String(input));

const requestMethod = (input, init) =>
    (init?.method ?? (typeof input === 'object' ? input?.method : undefined) ?? 'GET').toUpperCase();

export const isRetryableRequest = (input, init) => {
    const method = requestMethod(input, init);
    if (SAFE_METHODS.includes(method)) {
        return true;
    }
    if (method !== 'POST') {
        return false;
    }
    let path = '';
    try {
        path = new URL(requestUrl(input)).pathname;
    } catch (err) {
        return false;
    }
    return SAFE_POST_PATHS.some((safe) => path.endsWith(safe));
};

/** The connection failed before any HTTP response (not an HTTP error status, not an abort). */
export const isConnectionLost = (error) =>
    error?.name !== 'AbortError' && error instanceof TypeError && /network request failed/i.test(error.message ?? '');

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

export const createRetryingFetch = (baseFetch = (...args) => fetch(...args), delayMs = RETRY_DELAY_MS) =>
    async (input, init) => {
        try {
            return await baseFetch(input, init);
        } catch (error) {
            if (!isConnectionLost(error) || init?.signal?.aborted || !isRetryableRequest(input, init)) {
                throw error;
            }
            if (__DEV__) console.log('[net] connection lost, retrying once:', requestUrl(input));
            await wait(delayMs);
            return baseFetch(input, init);
        }
    };

export const retryingFetch = createRetryingFetch();
