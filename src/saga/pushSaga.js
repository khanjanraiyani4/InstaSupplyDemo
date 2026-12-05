import { Platform } from 'react-native';
import { eventChannel } from 'redux-saga';
import { call, fork, put, race, take, takeLatest } from 'redux-saga/effects';

import * as TYPES from '../actions/types';
import { notificationOpened } from '../actions/notificationAction';
import { getOrdersStart } from '../actions/orderAction';
import { getDriverDashboardStart } from '../actions/driverAction';
import { pushApi } from '../api/pushApi';
import {
    createChannels,
    deletePushToken,
    displayForegroundMessage,
    getInitialOpen,
    getPushToken,
    isPushAvailable,
    onForegroundMessage,
    onNotificationOpen,
    onPushTokenRefresh,
    requestPushPermission,
} from '../notifications/push';

// Token registered for the current user (removed again at logout).
let registeredToken = null;

const channelOf = (subscribe) => eventChannel(emit => subscribe(value => emit({ value })));

function* registerToken(token) {
    if (!token) return;
    try {
        yield call(pushApi.registerPushTokenApi, { token, platform: Platform.OS });
        registeredToken = token;
    } catch (error) {
        if (__DEV__) console.log('[push] register token failed', error);
    }
}

function* watchTokenRefresh() {
    const channel = yield call(channelOf, onPushTokenRefresh);
    try {
        while (true) {
            const { value } = yield take(channel);
            yield call(registerToken, value);
        }
    } finally {
        channel.close();
    }
}

// Foreground: show the notification and refresh what's on screen.
function* watchForegroundMessages() {
    const channel = yield call(channelOf, onForegroundMessage);
    try {
        while (true) {
            const { value: message } = yield take(channel);
            try {
                yield call(displayForegroundMessage, message);
            } catch (error) {
                if (__DEV__) console.log('[push] display failed', error);
            }
            yield put(message?.data?.role === 'driver' ? getDriverDashboardStart() : getOrdersStart());
        }
    } finally {
        channel.close();
    }
}

// Taps while the app is running (background or foreground).
function* watchOpens() {
    const channel = yield call(channelOf, onNotificationOpen);
    try {
        while (true) {
            const { value } = yield take(channel);
            yield put(notificationOpened(value));
        }
    } finally {
        channel.close();
    }
}

function* pushSession() {
    if (!isPushAvailable()) return;
    try {
        yield fork(watchOpens);
        yield fork(watchForegroundMessages);

        // App opened from closed by tapping a notification.
        const initial = yield call(getInitialOpen);
        if (initial) yield put(notificationOpened(initial));

        yield call(createChannels);
        const granted = yield call(requestPushPermission);
        if (granted) {
            yield call(registerToken, yield call(getPushToken));
            yield fork(watchTokenRefresh);
        }
        // Keep the listeners until logout (race in watchPushSession).
        while (true) yield take('__never__');
    } catch (error) {
        if (__DEV__) console.log('[push] session failed', error);
    }
}

/** Logout: this device stops receiving the user's notifications. Needs the session. */
export function* unregisterPush() {
    if (!isPushAvailable()) return;
    const token = registeredToken;
    registeredToken = null;
    if (token) {
        try {
            yield call(pushApi.unregisterPushTokenApi, token);
        } catch (error) {
            if (__DEV__) console.log('[push] unregister failed', error);
        }
    }
    try {
        yield call(deletePushToken); // a fresh token for the next user
    } catch (error) {
        if (__DEV__) console.log('[push] delete token failed', error);
    }
}

function* watchPushSession() {
    yield race({
        session: call(pushSession),
        stop: take([TYPES.LOGOUT_START, TYPES.LOGOUT]),
    });
}

export default function* pushSaga() {
    yield takeLatest(TYPES.PUSH_REGISTER, watchPushSession);
}
