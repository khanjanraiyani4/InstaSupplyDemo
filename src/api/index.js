import axios from 'axios';
import { store } from '../reducers/store';
import { logoutStart } from '../actions/authAction';
import { supabase } from './supabase';
import { BASE_URL, TOKEN, REFRESH_TOKEN } from '../utils/constants';

// ✅ MMKV helpers
import { getStorageData, setStorageData, clearStorage } from '../utils/global';

const defaultHeaders = {
    'Content-Type': 'application/json',
};

const url = (path) => {
    return BASE_URL + path;
};

const getHeaders = async (auth) => {
    let headers = { ...defaultHeaders };

    if (auth) {
        const token = await getAuthToken();
        if (token) {
            headers = { ...headers, authorization: `Bearer ${token}` };
        }
    }

    return headers;
};

/**
 * Returns common params derived from the logged-in user stored in Redux.
 * These are automatically merged into every API request so callers
 * don't have to pass them manually each time.
 */
const getCommonParams = () => {

    return {};
};

export const apiService = axios.create({});

/* ============================
   API METHODS
============================ */

export const get = async (path, params = {}, auth = true) => {
    const headers = await getHeaders(auth);
    const commonParams = getCommonParams();
    return apiService.get(url(path), {
        params: { ...commonParams, ...params },
        headers,
    });
};

export const post = async (path, params = {}, auth = true) => {
    const headers = await getHeaders(auth);
    const commonParams = getCommonParams();
    const mergedParams = { ...commonParams, ...params };
    let resp = await apiService.post(url(path), mergedParams, {
        headers,
    });
    return resp;
};

export const put = async (path, params = {}, auth = true) => {
    const headers = await getHeaders(auth);
    const commonParams = getCommonParams();
    return apiService.put(url(path), { ...commonParams, ...params }, {
        headers,
    });
};

export const patch = async (path, params = {}, auth = true) => {
    const headers = await getHeaders(auth);
    const commonParams = getCommonParams();
    return apiService.patch(url(path), { ...commonParams, ...params }, {
        headers,
    });
};

export const deleteRequest = async (path, params = {}, auth = true) => {
    const headers = await getHeaders(auth);
    const commonParams = getCommonParams();
    return apiService.delete(url(path), {
        params: { ...commonParams, ...params },
        headers,
    });
};

export const upload = async (path, params = {}, auth = true) => {
    const headers = await getHeaders(auth);

    return apiService.post(url(path), params, {
        headers: {
            ...headers,
            'content-type': 'multipart/form-data',
        },
    });
};

export const download = async (path, params = {}, auth = true) => {
    const headers = await getHeaders(auth);
    const commonParams = getCommonParams();

    return apiService.get(url(path), {
        responseType: 'blob',
        params: { ...commonParams, ...params },
        headers,
    });
};

/* ============================
   INTERCEPTORS
============================ */

apiService.interceptors.request.use(
    config => config,
    error => Promise.reject(error),
);

const REFRESH_PATH = '/auth/refresh';

// Ends the session: authSaga signs out of Supabase, wipes every reducer
// (LOGOUT) and returns to Login; then drop the stored tokens.
const endSession = () => {
    store.dispatch(logoutStart());
    // ✅ Clear MMKV instead of AsyncStorage
    clearStorage();
};

// In-flight refresh, shared by every request that 401s at the same time. Without
// this, N concurrent 401s would fire N refreshes — and because each refresh
// rotates the token server-side, all but one would be invalidated and the user
// would be logged out despite having a valid session.
let refreshInFlight = null;

const requestNewAccessToken = async () => {
    // Supabase session: let the Supabase client refresh (it persists to MMKV).
    const { data: current } = await supabase.auth.getSession();
    if (current?.session) {
        const { data, error } = await supabase.auth.refreshSession();
        if (error || !data?.session?.access_token) {
            throw error ?? new Error('supabase refresh returned no session');
        }
        return data.session.access_token;
    }

    const refreshToken = getStorageData(REFRESH_TOKEN);
    if (!refreshToken) throw new Error('no refresh token stored');

    // Deliberately a bare axios call, NOT apiService: /auth/refresh answers 401
    // for an expired refresh token, which would re-enter this interceptor and
    // recurse. A plain request has no interceptors to trip.
    const resp = await axios.post(
        url(REFRESH_PATH),
        { refresh_token: `${refreshToken}` },
        { headers: { ...defaultHeaders } },
    );

    const access = resp?.data?.access_token ?? resp?.data?.session?.access_token;
    if (!access) throw new Error('refresh response carried no access_token');

    // The endpoint may rotate the refresh token too — persist it when present so
    // the next refresh uses the current one.
    const rotated = resp?.data?.refresh_token ?? resp?.data?.session?.refresh_token;
    setStorageData(TOKEN, access);
    if (rotated) setStorageData(REFRESH_TOKEN, rotated);

    return access;
};

const refreshAccessToken = () => {
    if (!refreshInFlight) {
        refreshInFlight = requestNewAccessToken().finally(() => {
            refreshInFlight = null;
        });
    }
    return refreshInFlight;
};

apiService.interceptors.response.use(
    response => response,
    async error => {
        // Log every failed request in dev. Several callers may swallow these,
        // so this is the only place they are guaranteed to be seen.
        // (Hook a crash reporter in here later if one is added.)
        const cfg = error?.config;
        const status = error?.response?.status ?? 'network';
        if (__DEV__) {
            console.log(`[api] ${cfg?.method?.toUpperCase?.() ?? '?'} ${cfg?.url ?? '?'} → ${status}`);
        }

        if (error?.response?.data?.code === 404) {
            return Promise.reject(error);
        }

        if (error?.response?.data?.message) {
            console.log(error.response.data.message);
        }

        // ── 401: refresh once, then replay the original request ──
        // Matched on the HTTP status. The old check read `data.code === 401`,
        // but this API answers `{ error: { code: 'UNAUTHORIZED' } }`, so that
        // branch never fired and expired tokens simply failed silently.
        const isUnauthorized = error?.response?.status === 401;
        const isRefreshCall = typeof cfg?.url === 'string' && cfg.url.includes(REFRESH_PATH);

        // A 401 on a request that carried no bearer token is not an expired
        // session — it's a wrong password on /auth/login, or a guest hitting a
        // signed-in endpoint. Refreshing is pointless and ending the session
        // would wipe the guest's state for nothing.
        const sentToken = !!cfg?.headers?.authorization;
        if (isUnauthorized && !sentToken) {
            return Promise.reject(error);
        }

        if (isUnauthorized && cfg && !cfg._retried && !isRefreshCall) {
            cfg._retried = true;                    // one attempt per request
            try {
                // Concurrent 401s do not arrive together, so an in-flight guard
                // alone is not enough — a handler running just after the first
                // refresh resolved would start another. If the stored token has
                // already moved on from the one this request used, that refresh
                // has happened: replay with the current token instead.
                const usedToken = String(cfg.headers?.authorization ?? '')
                    .replace(/^Bearer\s+/i, '');
                const storedToken = await getAuthToken();

                const token = (storedToken && usedToken && `${storedToken}` !== usedToken)
                    ? `${storedToken}`
                    : await refreshAccessToken();

                cfg.headers = { ...cfg.headers, authorization: `Bearer ${token}` };
                return apiService(cfg);             // replay with the new token
            } catch (refreshErr) {
                if (__DEV__) console.log('[api] token refresh failed → logout', refreshErr);
                endSession();
                return Promise.reject(error);
            }
        }

        if (isUnauthorized) {
            endSession();
            return Promise.reject(error);
        }

        return Promise.reject(error);
    },
);

/* ============================
   AUTH HELPERS (MMKV)
============================ */

export const getAuthToken = async () => {
    // Prefer the Supabase session's access token (getSession refreshes it if expired).
    try {
        const { data: sessionData } = await supabase.auth.getSession();
        if (sessionData?.session?.access_token) {
            return sessionData.session.access_token;
        }
    } catch (err) {
        if (__DEV__) console.log('[api] getSession failed', err);
    }

    const data = getStorageData(TOKEN);

    if (data) {
        return `${data}`;
    }
    return null;
};

// Was reading `TOKEN.refresh.token`, but TOKEN holds the access token as a bare
// string — so this always returned ''. The refresh token has its own key now.
export const getRefreshToken = async () => {
    const data = getStorageData(REFRESH_TOKEN);

    if (data) {
        return `${data}`;
    }
    return null;
};

// Persists the token pair from a login/register/refresh response. Field names are
// matched leniently because the API has been seen to nest them under `session`.
export const persistAuthTokens = (data) => {
    const access = data?.access_token ?? data?.session?.access_token;
    const refresh = data?.refresh_token ?? data?.session?.refresh_token;
    if (access) setStorageData(TOKEN, access);
    if (refresh) setStorageData(REFRESH_TOKEN, refresh);
    return !!access;
};

// Pulls the `{ error: { code, message } }` body this API answers with out of an
// axios error. `NETWORK` when no response arrived at all (offline, timeout).
export const getApiError = (error) => {
    if (!error?.response) return { code: 'NETWORK', message: null };
    const body = error.response.data?.error;
    return { code: body?.code ?? 'UNKNOWN', message: body?.message ?? null };
};
