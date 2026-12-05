import { AppState, Vibration } from 'react-native';
import { buffers, eventChannel } from 'redux-saga';
import { all, call, cancel, delay, fork, put, race, select, take, takeLatest } from 'redux-saga/effects';

import * as driverAction from '../actions/driverAction';
import * as TYPES from '../actions/types';
import { driverApi } from '../api/driverApi';
import { getApiErrorMessage } from '../utils/apiErrors';
import { distanceMeters, getCurrentDelivery, isActiveDelivery } from '../utils/deliveryStatus';
import { requestLocationPermission, watchPosition } from '../utils/location';
import {
    BACKGROUND_LOCATION_AVAILABLE,
    UPLOAD_HEARTBEAT_MS,
    UPLOAD_MIN_DISTANCE_M,
    UPLOAD_MIN_INTERVAL_MS,
    startBackgroundLocation,
    stopBackgroundLocation,
} from '../utils/backgroundLocation';

// Renew the background tracker's 12 h token when less than this is left.
const SHARING_RENEW_BEFORE_MS = 60 * 60000;

// Route + ETA refresh (Google Routes API via the delivery-route function).
const ROUTE_REFRESH_MS = 60000;
const ROUTE_NOT_CONFIGURED_RETRY_MS = 5 * 60000;
const ROUTE_CHECK_EVERY_MS = 15000;

const activeIds = (deliveries) => deliveries.filter(isActiveDelivery).map(d => d.id);

// ── Dashboard ────────────────────────────────────────────────────────────────
function* loadDashboard() {
    try {
        const before = yield select(state => state.driver);
        const data = yield call(driverApi.getDashboardApi);
        yield put(driverAction.getDriverDashboardSuccess(data));

        // A delivery that wasn't active before was just assigned to this driver.
        if (before.loaded) {
            const known = new Set(activeIds(before.deliveries));
            const fresh = activeIds(data.deliveries).filter(id => !known.has(id));
            const settings = yield select(state => state.driverSettings);
            if (fresh.length && settings.newDeliveryAlerts) {
                yield put(driverAction.newDeliveryAssigned(fresh));
                if (settings.vibrate) Vibration.vibrate(400);
            }
        }
    } catch (error) {
        if (__DEV__) console.log('[driver] dashboard failed', error);
        yield put(driverAction.getDriverDashboardFailure(getApiErrorMessage(error)));
    }
}

// ── Online / offline ─────────────────────────────────────────────────────────
function* setOnline(action) {
    const online = !!action.data;
    try {
        if (online) {
            // Customers track drivers live, so location access is required.
            const granted = yield call(requestLocationPermission);
            if (!granted) {
                yield put(driverAction.driverLocationStatus('denied'));
                yield put(
                    driverAction.setDriverOnlineFailure(
                        'Allow location access to go online. Customers follow your location while you deliver.',
                    ),
                );
                return;
            }
        }
        const result = yield call(driverApi.setOnlineApi, online);
        yield put(driverAction.setDriverOnlineSuccess(result));
        yield put(driverAction.getDriverDashboardStart()); // may have new assignments
    } catch (error) {
        if (__DEV__) console.log('[driver] setOnline failed', error);
        yield put(driverAction.setDriverOnlineFailure(getApiErrorMessage(error)));
    }
}

// ── Picked up / Delivered ────────────────────────────────────────────────────
function* updateDeliveryStatus(action) {
    try {
        yield call(driverApi.updateDeliveryStatusApi, action.data);
        yield put(driverAction.updateDeliveryStatusSuccess(action.data));
        yield put(driverAction.getDriverDashboardStart());
    } catch (error) {
        if (__DEV__) console.log('[driver] updateDeliveryStatus failed', error);
        yield put(driverAction.updateDeliveryStatusFailure(getApiErrorMessage(error)));
        yield put(driverAction.getDriverDashboardStart()); // show the real state
    }
}

// ── Live GPS ─────────────────────────────────────────────────────────────────
function createPositionChannel() {
    return eventChannel(
        emit =>
            watchPosition(
                position => emit({ position }),
                error => emit({ error }),
            ),
        buffers.sliding(1), // only the latest fix matters
    );
}

function* uploadPosition(position) {
    try {
        yield call(driverApi.updateLocationApi, position);
        return true;
    } catch (error) {
        if (__DEV__) console.log('[driver] location upload failed', error);
        return false;
    }
}

// Native background sharing (keeps going when the app is backgrounded or
// closed). Returns { expiresAt } when running, null when unavailable — the
// app then uploads from JS while it is open, as before.
function* startNativeSharing() {
    if (!BACKGROUND_LOCATION_AVAILABLE) return null;
    try {
        const { token, expires_at: expiresAt } = yield call(driverApi.startLocationSharingApi);
        yield call(startBackgroundLocation, { token, expiresAt });
        return { expiresAt: new Date(expiresAt).getTime() };
    } catch (error) {
        if (__DEV__) console.log('[driver] background sharing failed to start', error);
        return null;
    }
}

function* stopNativeSharing() {
    try {
        yield call(stopBackgroundLocation);
    } catch (error) {
        if (__DEV__) console.log('[driver] stopping background sharing failed', error);
    }
    try {
        yield call(driverApi.stopLocationSharingApi);
    } catch (error) {
        if (__DEV__) console.log('[driver] revoking sharing token failed', error);
    }
}

export function* trackLocation() {
    const granted = yield call(requestLocationPermission);
    if (!granted) {
        yield put(driverAction.driverLocationStatus('denied'));
        return;
    }
    yield put(driverAction.driverLocationStatus('tracking'));

    // While native sharing runs it does the uploading; JS only watches the
    // position for the driver's own map.
    let sharing = yield call(startNativeSharing);
    const channel = yield call(createPositionChannel);
    let last = null; // { position, at } last uploaded (JS fallback)
    let latest = null;
    try {
        while (true) {
            const { event } = yield race({ event: take(channel), heartbeat: delay(UPLOAD_HEARTBEAT_MS) });

            if (event?.error) {
                // code 1 = PERMISSION_DENIED (both platforms)
                const denied = event.error.code === 1;
                yield put(driverAction.driverLocationStatus(denied ? 'denied' : 'error'));
                if (denied) return;
                continue;
            }

            const now = Date.now();
            if (event?.position) {
                latest = event.position;
                yield put(driverAction.driverPositionUpdate(latest));
                yield put(driverAction.driverLocationStatus('tracking'));
            }

            if (sharing) {
                if (sharing.expiresAt - now < SHARING_RENEW_BEFORE_MS) {
                    sharing = (yield call(startNativeSharing)) ?? sharing;
                }
                continue;
            }
            if (!latest) continue;

            const due =
                !last ||
                now - last.at >= UPLOAD_HEARTBEAT_MS ||
                (now - last.at >= UPLOAD_MIN_INTERVAL_MS &&
                    distanceMeters(last.position, latest) >= UPLOAD_MIN_DISTANCE_M);
            if (due && (yield call(uploadPosition, latest))) {
                last = { position: latest, at: now };
            }
        }
    } finally {
        channel.close(); // stops the in-app GPS watch
        // Offline with nothing to deliver, logged out, or permission revoked.
        // (A closed app never gets here, so native sharing carries on.)
        if (sharing) yield call(stopNativeSharing);
    }
}

// GPS runs while the driver is online or still has an active delivery.
const shouldTrack = state =>
    state.driver.isOnline || state.driver.deliveries.some(isActiveDelivery);

function* locationController() {
    let task = null;
    let trigger = null;
    while (true) {
        const want = yield select(shouldTrack);
        const finished = task && !task.isRunning();
        if (want && (!task || (finished && trigger?.type === TYPES.SET_DRIVER_ONLINE_SUCCESS))) {
            // (Re)start. After a denial, only retry when the driver taps Online again.
            task = yield fork(trackLocation);
        } else if (!want && task) {
            if (task.isRunning()) yield cancel(task);
            task = null;
            yield put(driverAction.driverLocationStatus('off'));
        }
        trigger = yield take([TYPES.GET_DRIVER_DASHBOARD_SUCCESS, TYPES.SET_DRIVER_ONLINE_SUCCESS]);
    }
}

// ── Route + ETA ──────────────────────────────────────────────────────────────
function* routeController() {
    let last = { key: null, at: 0 };
    let configured = true;
    while (true) {
        yield race({
            tick: delay(ROUTE_CHECK_EVERY_MS),
            change: take([TYPES.GET_DRIVER_DASHBOARD_SUCCESS, TYPES.SELECT_DELIVERY]),
        });

        const { current, position } = yield select(state => ({
            current: getCurrentDelivery(state.driver),
            position: state.driver.position,
        }));
        // The route starts from the position stored on the server, so wait for a fix.
        if (!current || !position) continue;

        const key = `${current.id}:${current.status}`;
        const now = Date.now();
        const every = configured ? ROUTE_REFRESH_MS : ROUTE_NOT_CONFIGURED_RETRY_MS;
        if (key === last.key && now - last.at < every) continue;
        last = { key, at: now };

        try {
            const result = yield call(driverApi.getRouteApi, current.id);
            configured = result?.configured !== false;
            yield put(driverAction.getDeliveryRouteSuccess({ deliveryId: current.id, ...result, fetchedAt: now }));
        } catch (error) {
            if (__DEV__) console.log('[driver] route failed', error);
            yield put(driverAction.getDeliveryRouteFailure(error?.message));
        }
    }
}

// ── Realtime + foreground refresh ────────────────────────────────────────────
function createDeliveriesChannel(driverId) {
    return eventChannel(
        emit => driverApi.subscribeToDeliveriesApi(driverId, change => emit({ change })),
        buffers.sliding(1),
    );
}

function createAppStateChannel() {
    return eventChannel(emit => {
        const sub = AppState.addEventListener('change', s => s === 'active' && emit({ active: true }));
        return () => sub.remove();
    }, buffers.sliding(1));
}

function* refreshOn(channel) {
    try {
        while (true) {
            yield take(channel);
            yield put(driverAction.getDriverDashboardStart());
        }
    } finally {
        channel.close();
    }
}

function* driverSession() {
    const driverId = yield select(state => state.auth.user?.id);
    if (!driverId) return;

    yield put(driverAction.getDriverDashboardStart());
    yield fork(refreshOn, yield call(createDeliveriesChannel, driverId));
    yield fork(refreshOn, yield call(createAppStateChannel));
    yield fork(locationController);
    yield fork(routeController);
    // Keep the session alive until it is cancelled (race below).
    while (true) yield take('__never__');
}

function* watchDriverSession() {
    while (true) {
        yield take(TYPES.DRIVER_SESSION_START);
        // Cancelling the session stops GPS, Realtime and route polling.
        yield race({
            session: call(driverSession),
            stop: take([TYPES.DRIVER_SESSION_STOP, TYPES.LOGOUT, TYPES.LOGOUT_START]),
        });
    }
}

function* driverSaga() {
    yield all([
        takeLatest(TYPES.GET_DRIVER_DASHBOARD_START, loadDashboard),
        takeLatest(TYPES.SET_DRIVER_ONLINE_START, setOnline),
        takeLatest(TYPES.UPDATE_DELIVERY_STATUS_START, updateDeliveryStatus),
        fork(watchDriverSession),
    ]);
}

export default driverSaga;
