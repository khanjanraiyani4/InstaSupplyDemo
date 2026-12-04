import cartReducer from '../src/reducers/cartReducer';
import * as cart from '../src/actions/cartAction';

const stud = { id: 'p1', name: '2x4x8 SPF Stud', price: '4.98', unit: 'each', category: 'Lumber' };
const cement = { id: 'p2', name: 'Portland Cement 30kg', price: 13.98, unit: 'bag', category: 'Concrete' };

const run = (...actions) => actions.reduce(cartReducer, undefined);

describe('cartReducer', () => {
    it('adds a product once and increments on repeat adds', () => {
        const state = run(cart.addToCart(stud), cart.addToCart(stud), cart.addToCart(cement));
        expect(state.items).toHaveLength(2);
        expect(state.items[0]).toMatchObject({ productId: 'p1', quantity: 2, price: 4.98 });
        expect(state.items[1]).toMatchObject({ productId: 'p2', quantity: 1 });
    });

    it('removes an item when decremented to zero', () => {
        const state = run(cart.addToCart(stud), cart.decrementCartItem('p1'));
        expect(state.items).toHaveLength(0);
    });

    it('caps quantity at 999 (server limit)', () => {
        let state = run(cart.addToCart(stud));
        for (let i = 0; i < 1005; i++) state = cartReducer(state, cart.incrementCartItem('p1'));
        expect(state.items[0].quantity).toBe(999);
    });

    it('resets the checkout idempotency key whenever the cart changes', () => {
        let state = run(cart.addToCart(stud), cart.setCheckoutRequestId('req-1'));
        expect(state.checkoutRequestId).toBe('req-1');
        state = cartReducer(state, cart.incrementCartItem('p1'));
        expect(state.checkoutRequestId).toBeNull();
        state = cartReducer(cartReducer(state, cart.setCheckoutRequestId('req-2')), cart.setDeliveryAddress('1 Main St'));
        expect(state.checkoutRequestId).toBeNull();
    });

    it('keeps the delivery address when the cart is cleared after an order', () => {
        const state = run(cart.addToCart(stud), cart.setDeliveryAddress('12 King St W'), cart.clearCart());
        expect(state.items).toHaveLength(0);
        expect(state.deliveryAddress).toBe('12 King St W');
    });
});
