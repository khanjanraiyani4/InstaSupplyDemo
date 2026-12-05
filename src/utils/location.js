import { PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';

Geolocation.setRNConfiguration({
    skipPermissionRequests: false,
    // In-app requests ask "While Using"; the native driver tracker asks to
    // upgrade to "Always" (iOS) for sharing after the app is closed.
    authorizationLevel: 'whenInUse',
    locationProvider: 'auto',
});

const DRIVER_RATIONALE = {
    title: 'Share your location',
    message: 'InstaSupply shares your location with customers while you are online or delivering.',
};

export const CUSTOMER_RATIONALE = {
    title: 'Use your location',
    message: 'InstaSupply uses your location to pin the exact delivery spot for your driver.',
};

/**
 * Asks for foreground location access. Resolves to true when granted.
 * rationale: Android dialog text (iOS uses NSLocationWhenInUseUsageDescription).
 */
export const requestLocationPermission = async (rationale = DRIVER_RATIONALE) => {
    if (Platform.OS === 'android') {
        const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION, {
            ...rationale,
            buttonPositive: 'Allow',
            buttonNegative: 'Not now',
        });
        return result === PermissionsAndroid.RESULTS.GRANTED;
    }
    return new Promise(resolve => {
        Geolocation.requestAuthorization(
            () => resolve(true),
            () => resolve(false),
        );
    });
};

/**
 * Watches the device position. Calls onPosition({ latitude, longitude,
 * accuracy, heading, timestamp }) and onError(error). Returns a stop function.
 */
export const watchPosition = (onPosition, onError) => {
    const id = Geolocation.watchPosition(
        ({ coords, timestamp }) =>
            onPosition({
                latitude: coords.latitude,
                longitude: coords.longitude,
                accuracy: coords.accuracy,
                heading: coords.heading,
                timestamp,
            }),
        error => onError?.(error),
        {
            enableHighAccuracy: true,
            distanceFilter: 10, // metres
            interval: 5000, // Android
            fastestInterval: 3000, // Android
        },
    );
    return () => Geolocation.clearWatch(id);
};

/** One position fix. Resolves to { latitude, longitude, accuracy }. */
export const getCurrentPosition = () =>
    new Promise((resolve, reject) => {
        Geolocation.getCurrentPosition(
            ({ coords }) =>
                resolve({ latitude: coords.latitude, longitude: coords.longitude, accuracy: coords.accuracy }),
            reject,
            { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 },
        );
    });
