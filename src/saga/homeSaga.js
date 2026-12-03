import { all, call, put, takeLatest } from 'redux-saga/effects';
import * as homeAction from '../actions/homeAction';
import * as TYPES from '../actions/types';
import { homeApi } from '../api/homeApi';

function* getDemo(action) {
    try {
        const response = yield call(homeApi.demoApi, action?.data);

        yield put(homeAction.getDemoSuccess(response.data));
    } catch (error) {
        yield put(homeAction.getDemoFailure());
    }
}

function* getProducts() {
    try {
        const response = yield call(homeApi.getProductsApi);

        yield put(homeAction.getProductsSuccess(response.data));
    } catch (error) {
        yield put(homeAction.getProductsFailure());
    }
}

function* homeSaga() {
    yield all([
        takeLatest(TYPES.GET_DEMO_START, getDemo),
        takeLatest(TYPES.GET_PRODUCTS_START, getProducts),
    ]);
}

export default homeSaga;
