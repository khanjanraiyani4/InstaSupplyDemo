import { all, fork } from 'redux-saga/effects';

import home from './homeSaga';
import auth from './authSaga';
import order from './orderSaga';

export default function* root() {
    yield all([
        fork(home),
        fork(auth),
        fork(order),
    ]);
}
