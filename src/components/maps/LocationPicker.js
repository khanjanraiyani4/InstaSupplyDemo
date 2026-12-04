import React, { useEffect, useRef } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import MapView, { Marker } from 'react-native-maps';

import { NavigateIcon } from '../shared/Icons';
import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';
import { MAP_PROVIDER } from '../../utils/mapsConfig';
import { hasCoords } from '../../utils/deliveryStatus';

const TORONTO = { latitude: 43.6532, longitude: -79.3832 };
const CLOSE = { latitudeDelta: 0.004, longitudeDelta: 0.004 };
const WIDE = { latitudeDelta: 0.2, longitudeDelta: 0.2 };

const hintFor = (location, status) => {
    if (status === 'denied') {
        return 'Location access is off. Tap the map to drop the pin at the delivery spot.';
    }
    if (!location) {
        return status === 'locating'
            ? 'Finding your location…'
            : 'Tap the map to drop a pin at the delivery spot.';
    }
    if (location.source === 'gps') return 'Pinned at your current location. Drag the pin to adjust.';
    if (location.source === 'saved') return 'Pinned at your saved location. Drag the pin to adjust.';
    return 'Pin set. Drag it or tap the map to move it.';
};

/**
 * Exact drop-off picker for checkout. The driver sees this pin on their map.
 *
 * props: location ({ latitude, longitude, source }), status (customer
 *        location status), onChange(location), onUseCurrent(), error, disabled
 */
const LocationPicker = ({ location, status, onChange, onUseCurrent, error, disabled = false }) => {
    const mapRef = useRef(null);
    const pinned = hasCoords(location) ? location : null;

    // Follow GPS / saved locations; a pin moved by hand is already in view.
    const key = pinned ? `${pinned.latitude.toFixed(5)},${pinned.longitude.toFixed(5)},${pinned.source}` : '';
    useEffect(() => {
        if (pinned && pinned.source !== 'pin') {
            mapRef.current?.animateToRegion({ latitude: pinned.latitude, longitude: pinned.longitude, ...CLOSE }, 400);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [key]);

    const setPin = ({ latitude, longitude }) => {
        if (!disabled) onChange({ latitude, longitude, source: 'pin' });
    };

    return (
        <View>
            <View style={[styles.mapWrap, !!error && styles.mapWrapError]}>
                <MapView
                    ref={mapRef}
                    provider={MAP_PROVIDER}
                    style={styles.map}
                    initialRegion={pinned ? { latitude: pinned.latitude, longitude: pinned.longitude, ...CLOSE } : { ...TORONTO, ...WIDE }}
                    showsUserLocation={status === 'ready'}
                    showsMyLocationButton={false}
                    toolbarEnabled={false}
                    onPress={e => setPin(e.nativeEvent.coordinate)}
                >
                    {pinned && (
                        <Marker
                            coordinate={{ latitude: pinned.latitude, longitude: pinned.longitude }}
                            title="Delivery spot"
                            draggable={!disabled}
                            onDragEnd={e => setPin(e.nativeEvent.coordinate)}
                        />
                    )}
                </MapView>
                {status === 'locating' && !pinned && (
                    <View style={styles.locating}>
                        <ActivityIndicator color={Colors.ink} />
                    </View>
                )}
            </View>

            <Text style={[styles.hint, !!error && styles.error]}>{error || hintFor(pinned, status)}</Text>

            <View style={styles.actions}>
                <TouchableOpacity
                    style={styles.button}
                    onPress={onUseCurrent}
                    disabled={disabled || status === 'locating'}
                    accessibilityRole="button"
                >
                    <NavigateIcon size={16} />
                    <Text style={styles.buttonText}>Use my current location</Text>
                </TouchableOpacity>
                {status === 'denied' && (
                    <TouchableOpacity onPress={() => Linking.openSettings()} accessibilityRole="button" hitSlop={8}>
                        <Text style={styles.link}>Turn on in Settings</Text>
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    mapWrap: {
        height: 200,
        borderRadius: 16,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: Colors.line,
        backgroundColor: Colors.surface,
    },
    mapWrapError: {
        borderColor: Colors.red,
    },
    map: {
        ...StyleSheet.absoluteFillObject,
    },
    locating: {
        ...StyleSheet.absoluteFillObject,
        alignItems: 'center',
        justifyContent: 'center',
    },
    hint: {
        marginTop: 10,
        fontFamily: Fonts.medium,
        fontSize: 13,
        lineHeight: 18,
        color: Colors.ink2,
    },
    error: {
        color: Colors.red,
    },
    actions: {
        flexDirection: 'row',
        alignItems: 'center',
        flexWrap: 'wrap',
        gap: 14,
        marginTop: 12,
    },
    button: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        paddingHorizontal: 14,
        paddingVertical: 9,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: Colors.line,
    },
    buttonText: {
        fontFamily: Fonts.bold,
        fontSize: 13,
        color: Colors.ink,
    },
    link: {
        fontFamily: Fonts.bold,
        fontSize: 13,
        color: Colors.ink,
        textDecorationLine: 'underline',
    },
});

export default LocationPicker;
