import * as TYPES from '../actions/types';

/**
 * Initial state
 */
const initialState = {
    dummyData: null,
    products: [],
    productsLoading: false,
    productsError: false,
};

/**
 * Reducer
 */
const homeReducer = (state = initialState, action) => {
    switch (action.type) {
        case TYPES.GET_DEMO_START:
            return { ...state };

        case TYPES.GET_DEMO_SUCCESS:
            return { ...state, dummyData: action.data };

        case TYPES.GET_DEMO_FAIL:
            return { ...state };

        case TYPES.GET_PRODUCTS_START:
            return { ...state, productsLoading: true, productsError: false };

        case TYPES.GET_PRODUCTS_SUCCESS:
            return { ...state, productsLoading: false, products: action.data };

        case TYPES.GET_PRODUCTS_FAIL:
            return { ...state, productsLoading: false, productsError: true };

        default:
            return state;
    }
};

export default homeReducer;
