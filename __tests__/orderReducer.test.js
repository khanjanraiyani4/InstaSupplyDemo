import orderReducer from '../src/reducers/orderReducer';
import * as order from '../src/actions/orderAction';
import { getProgressIndex } from '../src/utils/orderStatus';

const detail = {
    order: { id: 'o1', status: 'paid' },
    items: [],
    delivery: { id: 'd1', order_id: 'o1', driver_id: 'drv', status: 'assigned' },
    driverLocation: null,
};

describe('orderReducer realtime updates', () => {
    const base = orderReducer(
        orderReducer(undefined, order.getOrdersSuccess([{ id: 'o1', status: 'paid' }, { id: 'o2', status: 'pending' }])),
        order.getOrderDetailSuccess(detail),
    );

    it('patches the open order and the list entry', () => {
        const s = orderReducer(base, order.orderRealtimeUpdate({ id: 'o1', status: 'out_for_delivery' }));
        expect(s.detail.order.status).toBe('out_for_delivery');
        expect(s.orders.find(o => o.id === 'o1').status).toBe('out_for_delivery');
        expect(s.orders.find(o => o.id === 'o2').status).toBe('pending');
    });

    it('ignores deliveries and locations for other orders / drivers', () => {
        const a = orderReducer(base, order.deliveryRealtimeUpdate({ order_id: 'other', status: 'delivered' }));
        expect(a.detail.delivery.status).toBe('assigned');
        const b = orderReducer(base, order.driverLocationUpdate({ driver_id: 'someone-else', latitude: 1, longitude: 1 }));
        expect(b.detail.driverLocation).toBeNull();
    });

    it('applies the assigned driver location', () => {
        const loc = { driver_id: 'drv', latitude: 43.65, longitude: -79.38, updated_at: 'now' };
        const s = orderReducer(base, order.driverLocationUpdate(loc));
        expect(s.detail.driverLocation).toEqual(loc);
    });
});

describe('getProgressIndex', () => {
    it('combines order and delivery status', () => {
        expect(getProgressIndex({ status: 'pending' }, null)).toBe(0);
        expect(getProgressIndex({ status: 'paid' }, null)).toBe(1);
        expect(getProgressIndex({ status: 'paid' }, { status: 'in_transit' })).toBe(3);
        expect(getProgressIndex({ status: 'delivered' }, { status: 'in_transit' })).toBe(4);
    });
});
