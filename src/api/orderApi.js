import { supabase } from './supabase';

// PostgREST returns a one-to-one embed as an object, one-to-many as an array.
const firstOf = (value) => (Array.isArray(value) ? value[0] ?? null : value ?? null);

/**
 * Creates the order on the server via `place_order()`, with the delivery pin. The server re-reads
 * prices from `products`; only product ids and quantities are sent.
 */
const placeOrderApi = async ({ items, deliveryAddress, deliveryLocation, requestId }) => {
    const { data, error } = await supabase.rpc('place_order', {
        p_items: items.map(i => ({ product_id: i.productId, quantity: i.quantity })),
        p_delivery_address: deliveryAddress,
        p_delivery_latitude: deliveryLocation?.latitude ?? null,
        p_delivery_longitude: deliveryLocation?.longitude ?? null,
        p_client_request_id: requestId,
    });
    if (error) throw error;
    return data; // order id
};

/**
 * The signed-in customer's orders, newest first (RLS: own orders only).
 * Unpaid checkout drafts (pending / payment_failed) are not placed orders,
 * so they are left out.
 */
const getOrdersApi = async () => {
    const { data, error } = await supabase
        .from('orders')
        .select('id, status, total_amount, delivery_address, created_at, updated_at, order_items(quantity), deliveries(status)')
        .not('status', 'in', '(pending,payment_failed)')
        .order('created_at', { ascending: false });
    if (error) throw error;

    return (data ?? []).map(o => ({
        id: o.id,
        status: o.status,
        total_amount: o.total_amount,
        delivery_address: o.delivery_address,
        created_at: o.created_at,
        updated_at: o.updated_at,
        itemCount: (o.order_items ?? []).reduce((n, i) => n + i.quantity, 0),
        deliveryStatus: firstOf(o.deliveries)?.status ?? null,
    }));
};

/** One order with its items, delivery and (when visible) the driver's location. */
const getOrderDetailApi = async (orderId) => {
    const { data, error } = await supabase
        .from('orders')
        .select(
            'id, status, total_amount, delivery_address, delivery_latitude, delivery_longitude, created_at, updated_at, cancelled_at, ' +
                'payments(status, amount, refund_status, refunded_at), ' +
                'order_items(id, product_name, quantity, unit_price, subtotal), ' +
                'deliveries(id, order_id, driver_id, status, assigned_at, picked_up_at, delivered_at, ' +
                'pickup_name, pickup_address, pickup_latitude, pickup_longitude, ' +
                'dropoff_address, dropoff_latitude, dropoff_longitude)',
        )
        .eq('id', orderId)
        .maybeSingle();
    if (error) throw error;
    if (!data) throw new Error('ORDER_NOT_FOUND');

    const { order_items: items, deliveries, payments, ...order } = data;
    const delivery = firstOf(deliveries);
    const payment = firstOf(payments);

    let driverLocation = null;
    if (delivery?.driver_id) {
        // RLS returns the row only while the delivery is active.
        const res = await supabase
            .from('driver_locations')
            .select('driver_id, latitude, longitude, updated_at')
            .eq('driver_id', delivery.driver_id)
            .maybeSingle();
        if (!res.error) driverLocation = res.data;
    }

    return { order, items: items ?? [], delivery, driverLocation, payment };
};

/**
 * Live updates for one order. Realtime applies RLS, so driver_locations only
 * streams rows for this customer's active delivery.
 * Returns an unsubscribe function.
 */
const subscribeToOrderApi = (orderId, { onOrder, onDelivery, onDriverLocation }) => {
    const channel = supabase
        .channel(`order-${orderId}`)
        .on(
            'postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'orders', filter: `id=eq.${orderId}` },
            payload => onOrder(payload.new),
        )
        .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'deliveries', filter: `order_id=eq.${orderId}` },
            payload => payload.new && onDelivery(payload.new),
        )
        .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'driver_locations' },
            payload => payload.new && onDriverLocation(payload.new),
        )
        .subscribe();

    return () => {
        supabase.removeChannel(channel);
    };
};

export const orderApi = {
    placeOrderApi,
    getOrdersApi,
    getOrderDetailApi,
    subscribeToOrderApi,
};
