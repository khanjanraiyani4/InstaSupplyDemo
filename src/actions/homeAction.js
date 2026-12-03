import * as TYPES from './types';

export const getDemoStart = (data) => {
    return { type: TYPES.GET_DEMO_START, data };
};

export function getDemoSuccess(data) {
    return { type: TYPES.GET_DEMO_SUCCESS, data };
}

export function getDemoFailure() {
    return { type: TYPES.GET_DEMO_FAIL };
}

export const getProductsStart = () => {
    return { type: TYPES.GET_PRODUCTS_START };
};

export function getProductsSuccess(data) {
    return { type: TYPES.GET_PRODUCTS_SUCCESS, data };
}

export function getProductsFailure() {
    return { type: TYPES.GET_PRODUCTS_FAIL };
}
