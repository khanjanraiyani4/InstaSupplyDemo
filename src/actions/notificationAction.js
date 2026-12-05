import * as TYPES from './types';

/** Signed in: register this device for push and handle notification taps. */
export function pushRegister() {
    return { type: TYPES.PUSH_REGISTER };
}

/**
 * A notification was tapped (app in foreground, background or closed).
 * data: { kind, role, order_id?, delivery_id? } — the screens open it.
 */
export function notificationOpened(data) {
    return { type: TYPES.NOTIFICATION_OPENED, data };
}

export function notificationHandled() {
    return { type: TYPES.NOTIFICATION_HANDLED };
}
