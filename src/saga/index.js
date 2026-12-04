import { all, fork } from 'redux-saga/effects';

import home from './homeSaga';
import auth from './authSaga';
import order from './orderSaga';
import driver from './driverSaga';

export default function* root() {
    yield all([
        fork(home),
        fork(auth),
        fork(order),
        fork(driver),
    ]);
}
