import { Colors } from './colors';

// orders.status → label + badge colours (badge styles from instasupply.ca).
const STATUS = {
    pending: { label: 'Awaiting payment', bg: '#FCEFD0', fg: '#9A6A06' },
    paid: { label: 'Confirmed', bg: '#E7F5EC', fg: '#17693A' },
    assigned: { label: 'Driver assigned', bg: '#E7F5EC', fg: '#17693A' },
    out_for_delivery: { label: 'On the way', bg: '#E7F5EC', fg: '#17693A' },
    delivered: { label: 'Delivered', bg: Colors.chip, fg: Colors.ink },
    cancelled: { label: 'Cancelled', bg: Colors.redSoft, fg: Colors.red },
    payment_failed: { label: 'Payment failed', bg: Colors.redSoft, fg: Colors.red },
};

export const getStatusMeta = (status) =>
    STATUS[status] ?? { label: status ?? 'Unknown', bg: Colors.chip, fg: Colors.ink2 };

export const ACTIVE_STATUSES = ['pending', 'paid', 'assigned', 'out_for_delivery'];
export const isActiveOrder = (order) => ACTIVE_STATUSES.includes(order?.status);

// Delivery is live (driver location shared) only in these delivery states.
export const LIVE_DELIVERY_STATUSES = ['assigned', 'picked_up', 'in_transit'];

export const TRACKING_STEPS = [
    { key: 'placed', title: 'Order placed', caption: 'We received your order.' },
    { key: 'paid', title: 'Payment confirmed', caption: 'Your supplier is preparing the materials.' },
    { key: 'assigned', title: 'Driver assigned', caption: 'A driver is heading to the supplier.' },
    { key: 'on_the_way', title: 'On the way', caption: 'Your materials are headed to the jobsite.' },
    { key: 'delivered', title: 'Delivered', caption: 'Dropped off at your jobsite.' },
];

const ORDER_RANK = { pending: 0, paid: 1, assigned: 2, out_for_delivery: 3, delivered: 4 };
const DELIVERY_RANK = { pending: 1, assigned: 2, picked_up: 3, in_transit: 3, delivered: 4 };

/** Index of the furthest completed tracking step (order and delivery combined). */
export const getProgressIndex = (order, delivery) => {
    const fromOrder = ORDER_RANK[order?.status] ?? 0;
    const fromDelivery = delivery ? DELIVERY_RANK[delivery.status] ?? 0 : 0;
    return Math.max(fromOrder, fromDelivery);
};

export const shortOrderId = (id) => `#${String(id ?? '').slice(0, 8).toUpperCase()}`;

export const formatOrderDate = (iso) => {
    if (!iso) return '';
    const d = new Date(iso);
    const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    const h = d.getHours();
    const m = String(d.getMinutes()).padStart(2, '0');
    return `${months[d.getMonth()]} ${d.getDate()}, ${((h + 11) % 12) + 1}:${m} ${h < 12 ? 'AM' : 'PM'}`;
};
