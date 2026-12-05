import { eventChannel } from 'redux-saga';
import { all, call, fork, put, select, take, takeLatest } from 'redux-saga/effects';

import { supabase } from '../api/supabase';
import { authApi, PHONE_NOT_SET, PHONE_VERIFICATION_FAILED, PROFILE_NOT_FOUND } from '../api/authApi';
import { driverApi } from '../api/driverApi';
import * as authAction from '../actions/authAction';
import { captureCustomerLocation } from '../actions/customerAction';
import { pushRegister } from '../actions/notificationAction';
import { unregisterPush } from './pushSaga';
import * as TYPES from '../actions/types';
import { getAuthErrorMessage } from '../utils/authErrors';
import { needsPhoneVerification } from '../utils/jwt';
import NavigationService from '../navigations/navigationService';

const toAuthUser = (user) => ({ id: user.id, email: user.email ?? null });

/**
 * Once signed in: push notifications for everyone (also opens a notification
 * that launched the app); customers are asked for location (delivery pin).
 */
function* afterSignIn(profile) {
    yield put(pushRegister());
    if (profile?.role === 'customer') yield put(captureCustomerLocation());
}

/** Loads the profile; a signed-in user without one is signed out. */
function* loadProfileOrSignOut(user) {
    const profile = yield call(authApi.getProfileApi, user.id);
    if (!profile) {
        yield call(authApi.signOutApi);
        throw new Error(PROFILE_NOT_FOUND);
    }
    return profile;
}

/** Signed in and verified: profile → the user's app. */
function* enterApp(user, successAction) {
    const profile = yield call(loadProfileOrSignOut, user);
    yield put(successAction({ user: toAuthUser(user), profile }));
    yield call(NavigationService.startMainFlow, profile?.role);
    yield call(afterSignIn, profile);
}

/**
 * Step 2 of sign-in: the password was right, now the phone code. The session
 * can't read any data until the code is verified (server-side hook).
 */
function* startPhoneStep(user) {
    if (!user?.phone) {
        yield call(authApi.signOutApi);
        throw new Error(PHONE_NOT_SET);
    }
    yield put(authAction.phoneVerificationRequired({ phone: `+${String(user.phone).replace(/^\+/, '')}` }));
    yield call(NavigationService.startPhoneVerification);
    yield put(authAction.sendPhoneCodeStart());
}

// ── Session restoration (app launch) ─────────────────────────────────────────
// The only place the root is set at launch, so it happens exactly once.
function* restoreSession() {
    let session = null;
    try {
        session = yield call(authApi.getSessionApi);
    } catch (error) {
        if (__DEV__) console.log('[auth] restore: getSession failed', error);
    }

    if (session && needsPhoneVerification(session)) {
        // Closed during the phone-code step: start sign-in again.
        try {
            yield call(authApi.signOutApi);
        } catch (error) {
            if (__DEV__) console.log('[auth] restore: signOut failed', error);
        }
        session = null;
    }

    if (!session) {
        yield put(authAction.restoreSessionFailure());
        yield call(NavigationService.startAuthFlow);
        return;
    }

    let profile = null;
    try {
        profile = yield call(authApi.getProfileApi, session.user.id);
        if (!profile) {
            // Session for a user whose profile is gone (e.g. account deleted).
            yield call(authApi.signOutApi);
            yield put(authAction.restoreSessionFailure());
            yield call(NavigationService.startAuthFlow);
            return;
        }
    } catch (error) {
        // Offline at launch: keep the user signed in with the stored session;
        // the profile can be loaded later (opens the customer tabs).
        if (__DEV__) console.log('[auth] restore: profile fetch failed', error);
    }
    yield put(authAction.restoreSessionSuccess({ user: toAuthUser(session.user), profile }));
    yield call(NavigationService.startMainFlow, profile?.role);
    yield call(afterSignIn, profile);
}

// ── Login ────────────────────────────────────────────────────────────────────
function* login(action) {
    try {
        const { user, session } = yield call(authApi.signInApi, action?.data);
        if (needsPhoneVerification(session)) {
            yield call(startPhoneStep, user);
            return;
        }
        yield call(enterApp, user, authAction.getLoginSuccess);
    } catch (error) {
        yield put(authAction.getLoginFailure(getAuthErrorMessage(error)));
    }
}

// ── Signup (customers only) ──────────────────────────────────────────────────
function* signup(action) {
    try {
        const { user, session } = yield call(authApi.signUpApi, action?.data);

        if (!session || !user) {
            // Email confirmation is enabled: no session until the link is clicked.
            yield put(
                authAction.getSignupConfirmEmail(
                    'Account created. Check your email to confirm your address, then log in.',
                ),
            );
            return;
        }

        if (needsPhoneVerification(session)) {
            yield call(startPhoneStep, user);
            return;
        }
        yield call(enterApp, user, authAction.getSignupSuccess);
    } catch (error) {
        yield put(authAction.getSignupFailure(getAuthErrorMessage(error)));
    }
}

// ── Phone code (sign-in step 2) ──────────────────────────────────────────────
function* sendPhoneCode() {
    const phone = yield select(state => state.auth.phoneStep?.phone);
    if (!phone) return;
    try {
        yield call(authApi.sendPhoneCodeApi, phone);
        yield put(authAction.sendPhoneCodeSuccess(Date.now()));
    } catch (error) {
        if (__DEV__) console.log('[auth] send phone code failed', error);
        yield put(authAction.sendPhoneCodeFailure(getAuthErrorMessage(error)));
    }
}

function* verifyPhoneCode(action) {
    const phone = yield select(state => state.auth.phoneStep?.phone);
    try {
        const session = yield call(authApi.verifyPhoneCodeApi, { phone, code: action.data });
        if (!session || needsPhoneVerification(session)) throw new Error(PHONE_VERIFICATION_FAILED);
        yield call(enterApp, session.user, authAction.getLoginSuccess);
    } catch (error) {
        if (__DEV__) console.log('[auth] verify phone code failed', error);
        yield put(authAction.verifyPhoneCodeFailure(getAuthErrorMessage(error)));
    }
}

function* cancelPhoneVerification() {
    try {
        yield call(authApi.signOutApi);
    } catch (error) {
        if (__DEV__) console.log('[auth] signOut failed', error);
    }
    yield call(NavigationService.startAuthFlow);
}

// ── Forgot password ──────────────────────────────────────────────────────────
function* forgotPassword(action) {
    try {
        yield call(authApi.forgotPasswordApi, action?.data?.email);
        // Same message whether or not the account exists.
        yield put(
            authAction.forgotPasswordSuccess(
                'If an account exists for this email, a password reset link has been sent.',
            ),
        );
    } catch (error) {
        yield put(authAction.forgotPasswordFailure(getAuthErrorMessage(error)));
    }
}

// ── Logout ───────────────────────────────────────────────────────────────────
function* logout() {
    // A driver who logs out stops receiving deliveries (best effort; needs the
    // session, so it runs before signing out).
    const { role, isOnline } = yield select(state => ({
        role: state.auth.profile?.role,
        isOnline: state.driver?.isOnline,
    }));
    if (role === 'driver' && isOnline) {
        try {
            yield call(driverApi.setOnlineApi, false);
        } catch (error) {
            if (__DEV__) console.log('[auth] going offline failed', error);
        }
    }

    // This device stops getting the user's notifications (needs the session).
    yield call(unregisterPush);

    // Reset state first so the SIGNED_OUT listener below sees we initiated it.
    yield put(authAction.logout());
    try {
        yield call(authApi.signOutApi);
    } catch (error) {
        if (__DEV__) console.log('[auth] signOut failed', error);
    }
    yield call(NavigationService.startAuthFlow);
}

// ── Sign-outs the app didn't start (refresh token revoked / expired) ─────────
function createAuthChannel() {
    return eventChannel((emit) => {
        const { data } = supabase.auth.onAuthStateChange((event) => {
            // Only emit here — calling Supabase inside this callback can deadlock.
            emit(event);
        });
        return () => data.subscription.unsubscribe();
    });
}

function* watchAuthStateChanges() {
    const channel = yield call(createAuthChannel);
    while (true) {
        const event = yield take(channel);
        if (event === 'SIGNED_OUT') {
            const isAuthenticated = yield select((state) => state.auth.isAuthenticated);
            if (isAuthenticated) {
                yield put(authAction.logout());
                yield call(NavigationService.startAuthFlow);
            }
        }
    }
}

function* authSaga() {
    yield all([
        takeLatest(TYPES.RESTORE_SESSION_START, restoreSession),
        takeLatest(TYPES.GET_LOGIN_START, login),
        takeLatest(TYPES.GET_SIGNUP_START, signup),
        takeLatest(TYPES.FORGOT_PASSWORD_START, forgotPassword),
        takeLatest(TYPES.SEND_PHONE_CODE_START, sendPhoneCode),
        takeLatest(TYPES.VERIFY_PHONE_CODE_START, verifyPhoneCode),
        takeLatest(TYPES.CANCEL_PHONE_VERIFICATION, cancelPhoneVerification),
        takeLatest(TYPES.LOGOUT_START, logout),
        fork(watchAuthStateChanges),
    ]);
}

export default authSaga;
