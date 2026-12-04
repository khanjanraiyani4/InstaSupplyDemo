import { Platform } from 'react-native';
import { PROVIDER_DEFAULT, PROVIDER_GOOGLE } from 'react-native-maps';
import { GOOGLE_MAPS_API_KEY } from '@env';

/**
 * Map provider for react-native-maps.
 *
 * The Google Maps SDK key comes from GOOGLE_MAPS_API_KEY in .env and is
 * injected into the native builds (android/app/build.gradle and the iOS
 * "Inject Google Maps key" build phase) — it is never written in source.
 * It is an app-restricted SDK key (it ships inside every Maps app anyway);
 * the server key used for routes / geocoding stays in Supabase secrets.
 *
 * Android always uses Google Maps. iOS uses Google Maps when the key is set
 * and falls back to Apple Maps otherwise (Google on iOS crashes without one).
 */
export const GOOGLE_MAPS_CONFIGURED =
    typeof GOOGLE_MAPS_API_KEY === 'string' && GOOGLE_MAPS_API_KEY.trim().length > 0;

export const MAP_PROVIDER =
    Platform.OS === 'android' || GOOGLE_MAPS_CONFIGURED ? PROVIDER_GOOGLE : PROVIDER_DEFAULT;
