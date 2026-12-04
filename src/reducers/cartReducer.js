import * as TYPES from '../actions/types';

const MAX_QTY = 999; // same limit as place_order()

/**
 * Initial state
 */
const initialState = {
    items: [], // [{ productId, name, price, unit, category, quantity }]
    deliveryAddress: '',
    // Exact drop-off pin: { latitude, longitude, source: 'gps' | 'pin' | 'saved' }
    deliveryLocation: null,
    checkoutRequestId: null,
};

const updateQty = (items, productId, fn) =>
    items
        .map(i => (i.productId === productId ? { ...i, quantity: fn(i.quantity) } : i))
        .filter(i => i.quantity > 0);

/**
 * Reducer
 *
 * Any change to the items starts a new checkout (new idempotency key), so a
 * retry only ever reuses the key for the exact same cart.
 */
const cartReducer = (state = initialState, action) => {
    switch (action.type) {
        case TYPES.ADD_TO_CART: {
            const p = action.data;
            const exists = state.items.some(i => i.productId === p.id);
            const items = exists
                ? updateQty(state.items, p.id, q => Math.min(q + 1, MAX_QTY))
                : [
                      ...state.items,
                      {
                          productId: p.id,
                          name: p.name,
                          price: Number(p.price),
                          unit: p.unit ?? null,
                          category: p.category ?? null,
                          quantity: 1,
                      },
                  ];
            return { ...state, items, checkoutRequestId: null };
        }

        case TYPES.INCREMENT_CART_ITEM:
            return {
                ...state,
                items: updateQty(state.items, action.data, q => Math.min(q + 1, MAX_QTY)),
                checkoutRequestId: null,
            };

        case TYPES.DECREMENT_CART_ITEM:
            return {
                ...state,
                items: updateQty(state.items, action.data, q => q - 1),
                checkoutRequestId: null,
            };

        case TYPES.REMOVE_FROM_CART:
            return {
                ...state,
                items: state.items.filter(i => i.productId !== action.data),
                checkoutRequestId: null,
            };

        case TYPES.SET_DELIVERY_ADDRESS:
            return { ...state, deliveryAddress: action.data, checkoutRequestId: null };

        case TYPES.SET_DELIVERY_LOCATION:
            return { ...state, deliveryLocation: action.data, checkoutRequestId: null };

        case TYPES.SET_CHECKOUT_REQUEST_ID:
            return { ...state, checkoutRequestId: action.data };

        case TYPES.CLEAR_CART:
            // Keep the address and pin for the next order.
            return {
                ...initialState,
                deliveryAddress: state.deliveryAddress,
                deliveryLocation: state.deliveryLocation,
            };

        default:
            return state;
    }
};

export default cartReducer;
