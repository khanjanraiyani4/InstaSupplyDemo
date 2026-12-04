import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import MapView, { Marker, Polyline } from 'react-native-maps';

import { BoxIcon, PinIcon, TruckIcon } from '../shared/Icons';
import { Colors } from '../../utils/colors';
import { MAP_PROVIDER } from '../../utils/mapsConfig';
import { decodePolyline } from '../../utils/polyline';
import { hasCoords } from '../../utils/deliveryStatus';

const EDGE = { top: 60, right: 50, bottom: 60, left: 50 };
const TORONTO = { latitude: 43.6532, longitude: -79.3832 };

/**
 * Custom-view marker. Google Maps on iOS snapshots the child view; with
 * tracksViewChanges={false} from the start the snapshot can be taken before
 * the view is laid out, leaving an invisible pin. Track briefly, then stop
 * (keeps scrolling smooth).
 */
const ViewMarker = ({ children, ...props }) => {
    const [tracking, setTracking] = useState(true);
    useEffect(() => {
        const t = setTimeout(() => setTracking(false), 800);
        return () => clearTimeout(t);
    }, []);
    return (
        <Marker tracksViewChanges={tracking} {...props}>
            <View collapsable={false}>{children}</View>
        </Marker>
    );
};

/**
 * Map for one delivery, shared by the driver app and customer tracking:
 * driver (live), pickup, drop-off and — when the Routes API is configured —
 * the driving route. Fits everything in view when the points change.
 *
 * props: driver, pickup, dropoff ({ latitude, longitude }), polyline (encoded),
 *        showsUserLocation (driver app), style
 */
const DeliveryMap = ({ driver, pickup, dropoff, polyline, showsUserLocation = false, style }) => {
    const mapRef = useRef(null);
    const route = useMemo(() => decodePolyline(polyline), [polyline]);

    const points = useMemo(
        () => [driver, pickup, dropoff].filter(hasCoords).map(p => ({ latitude: p.latitude, longitude: p.longitude })),
        [driver, pickup, dropoff],
    );
    const first = points[0] ?? TORONTO;

    // Re-fit when a point appears/disappears or moves noticeably (~100 m).
    const fitKey = points.map(p => `${p.latitude.toFixed(3)},${p.longitude.toFixed(3)}`).join('|');
    useEffect(() => {
        if (points.length > 1) {
            mapRef.current?.fitToCoordinates(points, { edgePadding: EDGE, animated: true });
        } else if (points.length === 1) {
            mapRef.current?.animateCamera({ center: points[0], zoom: 14 }, { duration: 500 });
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fitKey]);

    return (
        <MapView
            ref={mapRef}
            provider={MAP_PROVIDER}
            style={[styles.map, style]}
            initialRegion={{ ...first, latitudeDelta: 0.08, longitudeDelta: 0.08 }}
            showsUserLocation={showsUserLocation}
            showsMyLocationButton={false}
            showsCompass={false}
            toolbarEnabled={false}
            onMapReady={() => {
                if (points.length > 1) mapRef.current?.fitToCoordinates(points, { edgePadding: EDGE, animated: false });
            }}
        >
            {route.length > 1 && <Polyline coordinates={route} strokeColor={Colors.ink} strokeWidth={4} />}

            {hasCoords(pickup) && (
                <ViewMarker coordinate={pickup} title="Pickup">
                    <View style={[styles.pin, styles.pickupPin]}>
                        <BoxIcon size={16} color={Colors.ink} />
                    </View>
                </ViewMarker>
            )}

            {hasCoords(dropoff) && (
                <ViewMarker coordinate={dropoff} title="Drop-off">
                    <View style={[styles.pin, styles.dropoffPin]}>
                        <PinIcon size={16} color={Colors.white} />
                    </View>
                </ViewMarker>
            )}

            {hasCoords(driver) && (
                <ViewMarker coordinate={driver} title="Driver" anchor={{ x: 0.5, y: 0.5 }}>
                    <View style={[styles.pin, styles.driverPin]}>
                        <TruckIcon size={18} color={Colors.white} />
                    </View>
                </ViewMarker>
            )}
        </MapView>
    );
};

const styles = StyleSheet.create({
    map: {
        height: 260,
    },
    pin: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 3,
        borderColor: Colors.white,
        shadowColor: '#000',
        shadowOpacity: 0.2,
        shadowRadius: 6,
        shadowOffset: { width: 0, height: 3 },
        elevation: 4,
    },
    driverPin: {
        backgroundColor: Colors.green,
    },
    pickupPin: {
        backgroundColor: '#FBEEC6',
    },
    dropoffPin: {
        backgroundColor: Colors.ink,
    },
});

export default DeliveryMap;
