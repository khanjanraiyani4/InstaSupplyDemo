import { PermissionsAndroid, Platform } from 'react-native';
import Geolocation from '@react-native-community/geolocation';

Geolocation.setRNConfiguration({
    skipPermissionRequests: false,
    authorizationLevel: 'whenInUse', // foreground only: no background tracking
    locationProvider: 'auto',
});

/** Asks for foreground location access. Resolves to true when granted. */
export const requestLocationPermission = async () => {
    if (Platform.OS === 'android') {
        const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION, {
            title: 'Share your location',
            message: 'InstaSupply shares your location with customers while you are online or delivering.',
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
