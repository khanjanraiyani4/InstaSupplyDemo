import { PermissionsAndroid, Platform } from 'react-native';

/**
 * Push notifications (Firebase Cloud Messaging + Notifee).
 *
 * The three app states:
 *  * foreground  — FCM hands the message to the app (onMessage); we show it
 *                  with Notifee, since Android doesn't show it by itself.
 *  * background  — Android shows the notification from the FCM payload;
 *  * closed      — same. A tap opens the app: onNotificationOpenedApp
 *                  (background) or getInitialNotification (closed).
 *
 * Android only for now (react-native.config.js doesn't link these modules on
 * iOS until an Apple Developer account / APNs key exists). Every function is
 * a no-op when push isn't available or Firebase isn't configured (no
 * google-services.json in the build).
 */
export const PUSH_SUPPORTED = Platform.OS === 'android';
export const ORDERS_CHANNEL_ID = 'orders';

let libs; // { getApps, messaging, notifee, AndroidImportance, EventType } | null

const load = () => {
    if (libs !== undefined) return libs;
    libs = null;
    if (!PUSH_SUPPORTED) return libs;
    try {
        const app = require('@react-native-firebase/app');
        const messaging = require('@react-native-firebase/messaging');
        const notifeeModule = require('@notifee/react-native');
        libs = {
            getApps: app.getApps,
            messaging,
            notifee: notifeeModule.default,
            AndroidImportance: notifeeModule.AndroidImportance,
            EventType: notifeeModule.EventType,
        };
    } catch (error) {
        if (__DEV__) console.log('[push] native modules unavailable', error);
    }
    return libs;
};

/** Push can be used: Android build with Firebase configured. */
export const isPushAvailable = () => {
    const l = load();
    if (!l) return false;
    try {
        return l.getApps().length > 0;
    } catch (error) {
        return false;
    }
};

const messagingInstance = () => libs.messaging.getMessaging();

/** "Order updates" channel — high importance so it pops up with sound. */
export const createChannels = async () => {
    if (!isPushAvailable()) return;
    await libs.notifee.createChannel({
        id: ORDERS_CHANNEL_ID,
        name: 'Order updates',
        description: 'Driver assigned, on the way, delivered and new deliveries.',
        importance: libs.AndroidImportance.HIGH,
        sound: 'default',
        vibration: true,
    });
};

/** Android 13+ asks the user; older versions allow notifications by default. */
export const requestPushPermission = async () => {
    if (!isPushAvailable()) return false;
    if (Platform.Version < 33) return true;
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
    return result === PermissionsAndroid.RESULTS.GRANTED;
};

export const getPushToken = async () => (isPushAvailable() ? libs.messaging.getToken(messagingInstance()) : null);

export const deletePushToken = async () => {
    if (isPushAvailable()) await libs.messaging.deleteToken(messagingInstance());
};

/** cb(token) when FCM rotates this device's token. Returns unsubscribe. */
export const onPushTokenRefresh = (cb) =>
    isPushAvailable() ? libs.messaging.onTokenRefresh(messagingInstance(), cb) : () => {};

/** cb(remoteMessage) for messages that arrive while the app is open. */
export const onForegroundMessage = (cb) =>
    isPushAvailable() ? libs.messaging.onMessage(messagingInstance(), cb) : () => {};

/** Shows a message that arrived in the foreground, like the system would. */
export const displayForegroundMessage = async (remoteMessage) => {
    if (!isPushAvailable()) return;
    const { notification, data = {} } = remoteMessage ?? {};
    if (!notification?.title && !notification?.body) return;
    await libs.notifee.displayNotification({
        // Same id/tag as the server: a newer update of an order replaces the older one.
        id: data.order_id ? `order-${data.order_id}` : undefined,
        title: notification.title,
        body: notification.body,
        data,
        android: {
            channelId: ORDERS_CHANNEL_ID,
            smallIcon: 'ic_notification',
            color: '#1F8A5B',
            pressAction: { id: 'default', launchActivity: 'default' },
        },
    });
};

/**
 * cb(data) when the user taps a notification while the app is running:
 * one shown by the system (app was in the background) or by us (foreground).
 * Returns unsubscribe.
 */
export const onNotificationOpen = (cb) => {
    if (!isPushAvailable()) return () => {};
    const offSystem = libs.messaging.onNotificationOpenedApp(messagingInstance(), msg => cb(msg?.data ?? {}));
    const offLocal = libs.notifee.onForegroundEvent(({ type, detail }) => {
        if (type === libs.EventType.PRESS) cb(detail?.notification?.data ?? {});
    });
    return () => {
        offSystem();
        offLocal();
    };
};

/** The notification that launched the app from closed, if any → data. */
export const getInitialOpen = async () => {
    if (!isPushAvailable()) return null;
    const remote = await libs.messaging.getInitialNotification(messagingInstance());
    if (remote) return remote.data ?? {};
    const local = await libs.notifee.getInitialNotification();
    return local?.notification?.data ?? null;
};

/**
 * Must run at startup, outside React (index.js). Messages with a
 * notification payload are shown by Android itself; these handlers only
 * need to exist so background delivery and taps are handled cleanly.
 */
export const registerBackgroundHandlers = () => {
    if (!isPushAvailable()) return;
    libs.messaging.setBackgroundMessageHandler(messagingInstance(), async () => {});
    libs.notifee.onBackgroundEvent(async () => {});
};
