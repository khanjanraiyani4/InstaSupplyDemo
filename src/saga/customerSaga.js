import { all, call, put, select, takeLatest } from 'redux-saga/effects';

import { customerApi } from '../api/customerApi';
import * as TYPES from '../actions/types';
import { setDeliveryAddress, setDeliveryLocation } from '../actions/cartAction';
import { customerLocationSaved, customerLocationStatus } from '../actions/customerAction';
import { CUSTOMER_RATIONALE, getCurrentPosition, requestLocationPermission } from '../utils/location';

/**
 * Puts a location into the cart. A pin the customer placed by hand is never
 * replaced automatically — only when they ask for their current location.
 */
function* applyToCart(location, source, force) {
    const { deliveryLocation, deliveryAddress } = yield select(state => state.cart);
    if (force || !deliveryLocation || deliveryLocation.source !== 'pin') {
        yield put(setDeliveryLocation({ latitude: location.latitude, longitude: location.longitude, source }));
    }
    if (!deliveryAddress?.trim() && location.address) {
        yield put(setDeliveryAddress(location.address));
    }
}

// Signup / login / app launch (customers), and "Use my current location".
export function* captureCustomerLocation(action) {
    const force = !!action?.data?.force;
    const role = yield select(state => state.auth.profile?.role);
    if (role !== 'customer') return;

    // 1. The saved address pre-fills the cart even without GPS access.
    if (!force) {
        try {
            const saved = yield call(customerApi.getSavedLocationApi);
            if (saved) {
                yield put(customerLocationSaved(saved));
                yield call(applyToCart, saved, 'saved', false);
            }
        } catch (error) {
            if (__DEV__) console.log('[customer] loading saved location failed', error);
        }
    }

    // 2. Ask for permission (the OS shows the prompt only once) and read GPS.
    yield put(customerLocationStatus('locating'));
    const granted = yield call(requestLocationPermission, CUSTOMER_RATIONALE);
    if (!granted) {
        yield put(customerLocationStatus('denied'));
        return;
    }

    let position;
    try {
        position = yield call(getCurrentPosition);
    } catch (error) {
        if (__DEV__) console.log('[customer] GPS failed', error);
        yield put(customerLocationStatus('unavailable'));
        return;
    }
    yield put(customerLocationStatus('ready'));
    yield call(applyToCart, position, 'gps', force);

    // 3. Store it with the delivery address (best effort).
    try {
        const saved = yield call(customerApi.saveLocationApi, position);
        if (saved) yield put(customerLocationSaved(saved));
    } catch (error) {
        if (__DEV__) console.log('[customer] saving location failed', error);
    }
}

function* customerSaga() {
    yield all([takeLatest(TYPES.CAPTURE_CUSTOMER_LOCATION, captureCustomerLocation)]);
}

export default customerSaga;
