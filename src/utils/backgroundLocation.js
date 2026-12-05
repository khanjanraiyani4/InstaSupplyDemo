import { NativeModules, PermissionsAndroid, Platform } from 'react-native';
import { SUPABASE_ANON_KEY, SUPABASE_URL } from '@env';

/**
 * Driver location sharing that keeps going in the background and after the
 * app is closed (native code — see LocationTrackingService.kt on Android and
 * DriverLocationTracker.swift on iOS). The native side uploads straight to
 * Supabase with a tracking token from start_location_sharing(); it never
 * gets the user's session.
 */
const Native = NativeModules.BackgroundLocation;

export const BACKGROUND_LOCATION_AVAILABLE = !!Native;

/**
 * Upload rule shared by the native tracker and the in-app fallback:
 * at most once every 10 s, and only after moving 20 m; while standing still,
 * a heartbeat every 30 s so the customer can see the driver is still there.
 */
export const UPLOAD_MIN_INTERVAL_MS = 10000;
export const UPLOAD_MIN_DISTANCE_M = 20;
export const UPLOAD_HEARTBEAT_MS = 30000;

/** Starts (or restarts with a new token) native sharing. Resolves true when running. */
export const startBackgroundLocation = async ({ token, expiresAt }) => {
    if (!Native) return false;
    if (Platform.OS === 'android' && Platform.Version >= 33) {
        // The "Sharing your location" notification; tracking works without it.
        await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS).catch(() => null);
    }
    await Native.start({
        supabaseUrl: SUPABASE_URL,
        anonKey: SUPABASE_ANON_KEY,
        token,
        expiresAtMs: new Date(expiresAt).getTime(),
        minIntervalMs: UPLOAD_MIN_INTERVAL_MS,
        minDistanceM: UPLOAD_MIN_DISTANCE_M,
        heartbeatMs: UPLOAD_HEARTBEAT_MS,
    });
    return true;
};

export const stopBackgroundLocation = async () => {
    if (Native) await Native.stop();
};
