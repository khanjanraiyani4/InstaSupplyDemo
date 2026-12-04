import { Colors } from './colors';

// deliveries.status → label + badge colours (same pill style as orders).
const STATUS = {
    pending: { label: 'Waiting for driver', bg: '#FCEFD0', fg: '#9A6A06' },
    assigned: { label: 'Go to pickup', bg: '#DCEAFE', fg: '#1D4ED8' },
    picked_up: { label: 'Picked up', bg: '#E7F5EC', fg: '#17693A' },
    in_transit: { label: 'On the way', bg: '#E7F5EC', fg: '#17693A' },
    delivered: { label: 'Delivered', bg: Colors.chip, fg: Colors.ink },
    cancelled: { label: 'Cancelled', bg: Colors.redSoft, fg: Colors.red },
};

export const getDeliveryStatusMeta = (status) =>
    STATUS[status] ?? { label: status ?? 'Unknown', bg: Colors.chip, fg: Colors.ink2 };

export const ACTIVE_DELIVERY_STATUSES = ['assigned', 'picked_up', 'in_transit'];
export const FINISHED_DELIVERY_STATUSES = ['delivered', 'cancelled'];

export const isActiveDelivery = (d) => ACTIVE_DELIVERY_STATUSES.includes(d?.status);

/** Deliveries the driver is working on: picked-up first, then oldest assignment. */
export const sortActive = (deliveries) =>
    deliveries
        .filter(isActiveDelivery)
        .sort((a, b) => {
            const rank = (d) => (d.status === 'assigned' ? 1 : 0);
            return rank(a) - rank(b) || new Date(a.assigned_at) - new Date(b.assigned_at);
        });

export const isSameDay = (iso, now = new Date()) => {
    if (!iso) return false;
    const d = new Date(iso);
    return (
        d.getFullYear() === now.getFullYear() &&
        d.getMonth() === now.getMonth() &&
        d.getDate() === now.getDate()
    );
};

/** Today's numbers for the driver home screen. */
export const todaySummary = (deliveries, now = new Date()) => {
    const delivered = deliveries.filter(d => d.status === 'delivered' && isSameDay(d.delivered_at, now));
    return {
        delivered: delivered.length,
        active: deliveries.filter(isActiveDelivery).length,
        value: delivered.reduce((sum, d) => sum + Number(d.order?.total_amount || 0), 0),
    };
};

export const hasCoords = (p) =>
    typeof p?.latitude === 'number' && typeof p?.longitude === 'number';

export const formatDuration = (seconds) => {
    if (!Number.isFinite(seconds) || seconds <= 0) return null;
    const min = Math.max(1, Math.round(seconds / 60));
    if (min < 60) return `${min} min`;
    const h = Math.floor(min / 60);
    const m = min % 60;
    return m ? `${h} h ${m} min` : `${h} h`;
};

export const formatDistance = (meters) => {
    if (!Number.isFinite(meters) || meters <= 0) return null;
    return meters < 1000 ? `${Math.round(meters)} m` : `${(meters / 1000).toFixed(1)} km`;
};

/** "3:42 PM" arrival time for a route duration. */
export const formatEta = (seconds, now = Date.now()) => {
    if (!Number.isFinite(seconds) || seconds <= 0) return null;
    const d = new Date(now + seconds * 1000);
    const h = d.getHours();
    const m = String(d.getMinutes()).padStart(2, '0');
    return `${((h + 11) % 12) + 1}:${m} ${h < 12 ? 'AM' : 'PM'}`;
};

/** Distance in metres between two coordinates (haversine). */
export const distanceMeters = (a, b) => {
    if (!hasCoords(a) || !hasCoords(b)) return Infinity;
    const R = 6371000;
    const rad = (x) => (x * Math.PI) / 180;
    const dLat = rad(b.latitude - a.latitude);
    const dLng = rad(b.longitude - a.longitude);
    const h =
        Math.sin(dLat / 2) ** 2 +
        Math.cos(rad(a.latitude)) * Math.cos(rad(b.latitude)) * Math.sin(dLng / 2) ** 2;
    return 2 * R * Math.asin(Math.sqrt(h));
};

/**
 * The delivery shown on the Active tab: the one the driver picked if it is
 * still active, otherwise the first active one (picked-up first).
 */
export const getCurrentDelivery = (driverState) => {
    const active = sortActive(driverState?.deliveries ?? []);
    return active.find(d => d.id === driverState?.selectedDeliveryId) ?? active[0] ?? null;
};

// Customer tracking: how close the driver is to the drop-off pin.
export const ARRIVED_METERS = 100;
export const APPROACHING_METERS = 1000;
export const APPROACHING_SECONDS = 3 * 60;

/**
 * Where the driver is on the drop-off leg (after pickup):
 *   { state: 'arrived' | 'approaching' | 'on_the_way', meters }
 * or null when it can't be told (not picked up yet, no position / pin).
 * routeSeconds (optional): driving time from the Routes API.
 */
export const getArrivalState = ({ status, driver, dropoff, routeSeconds }) => {
    if (status !== 'picked_up' && status !== 'in_transit') return null;
    const meters = distanceMeters(driver, dropoff);
    if (!Number.isFinite(meters)) return null;
    if (meters <= ARRIVED_METERS) return { state: 'arrived', meters };
    if (meters <= APPROACHING_METERS || (routeSeconds > 0 && routeSeconds <= APPROACHING_SECONDS)) {
        return { state: 'approaching', meters };
    }
    return { state: 'on_the_way', meters };
};
