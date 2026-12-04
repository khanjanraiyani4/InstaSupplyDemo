import * as TYPES from './types';

// product: { id, name, price, unit, category }
export const addToCart = (product) => {
    return { type: TYPES.ADD_TO_CART, data: product };
};

export const incrementCartItem = (productId) => {
    return { type: TYPES.INCREMENT_CART_ITEM, data: productId };
};

export const decrementCartItem = (productId) => {
    return { type: TYPES.DECREMENT_CART_ITEM, data: productId };
};

export const removeFromCart = (productId) => {
    return { type: TYPES.REMOVE_FROM_CART, data: productId };
};

export const clearCart = () => {
    return { type: TYPES.CLEAR_CART };
};

export const setDeliveryAddress = (address) => {
    return { type: TYPES.SET_DELIVERY_ADDRESS, data: address };
};

// location: { latitude, longitude, source: 'gps' | 'pin' | 'saved' }
export const setDeliveryLocation = (location) => {
    return { type: TYPES.SET_DELIVERY_LOCATION, data: location };
};

export const setCheckoutRequestId = (requestId) => {
    return { type: TYPES.SET_CHECKOUT_REQUEST_ID, data: requestId };
};
