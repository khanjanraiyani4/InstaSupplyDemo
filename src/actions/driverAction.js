import * as TYPES from './types';

// ── Session (driver tabs mounted) ──
export const driverSessionStart = () => {
    return { type: TYPES.DRIVER_SESSION_START };
};

export const driverSessionStop = () => {
    return { type: TYPES.DRIVER_SESSION_STOP };
};

// ── Dashboard ──
export const getDriverDashboardStart = () => {
    return { type: TYPES.GET_DRIVER_DASHBOARD_START };
};

// data: { isOnline, deliveries }
export function getDriverDashboardSuccess(data) {
    return { type: TYPES.GET_DRIVER_DASHBOARD_SUCCESS, data };
}

export function getDriverDashboardFailure(error) {
    return { type: TYPES.GET_DRIVER_DASHBOARD_FAIL, error };
}

// ── Online / offline ──
export const setDriverOnlineStart = (online) => {
    return { type: TYPES.SET_DRIVER_ONLINE_START, data: online };
};

export function setDriverOnlineSuccess(online) {
    return { type: TYPES.SET_DRIVER_ONLINE_SUCCESS, data: online };
}

export function setDriverOnlineFailure(error) {
    return { type: TYPES.SET_DRIVER_ONLINE_FAIL, error };
}

// ── Picked up / Delivered ──
export const updateDeliveryStatusStart = (deliveryId, status) => {
    return { type: TYPES.UPDATE_DELIVERY_STATUS_START, data: { deliveryId, status } };
};

export function updateDeliveryStatusSuccess(data) {
    return { type: TYPES.UPDATE_DELIVERY_STATUS_SUCCESS, data };
}

export function updateDeliveryStatusFailure(error) {
    return { type: TYPES.UPDATE_DELIVERY_STATUS_FAIL, error };
}

export const selectDelivery = (deliveryId) => {
    return { type: TYPES.SELECT_DELIVERY, data: deliveryId };
};

// ── GPS ──
// data: { latitude, longitude, accuracy, heading, timestamp }
export function driverPositionUpdate(data) {
    return { type: TYPES.DRIVER_POSITION_UPDATE, data };
}

// status: 'off' | 'tracking' | 'denied' | 'error'
export function driverLocationStatus(status) {
    return { type: TYPES.DRIVER_LOCATION_STATUS, data: status };
}

// ── Route + ETA ──
export const getDeliveryRouteStart = (deliveryId) => {
    return { type: TYPES.GET_DELIVERY_ROUTE_START, data: deliveryId };
};

// data: { deliveryId, configured, target, dropoff, route, fetchedAt }
export function getDeliveryRouteSuccess(data) {
    return { type: TYPES.GET_DELIVERY_ROUTE_SUCCESS, data };
}

export function getDeliveryRouteFailure(error) {
    return { type: TYPES.GET_DELIVERY_ROUTE_FAIL, error };
}

// ── Notices / settings ──
export function newDeliveryAssigned(deliveryIds) {
    return { type: TYPES.NEW_DELIVERY_ASSIGNED, data: deliveryIds };
}

export const dismissDriverNotice = () => {
    return { type: TYPES.DISMISS_DRIVER_NOTICE };
};

export const clearDriverError = () => {
    return { type: TYPES.CLEAR_DRIVER_ERROR };
};

// key: 'newDeliveryAlerts' | 'vibrate'
export const setDriverSetting = (key, value) => {
    return { type: TYPES.SET_DRIVER_SETTING, data: { key, value } };
};
