import React, { useEffect, useMemo, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Polyline } from 'react-native-maps';

import ViewMarker from './ViewMarker';
import { VehicleTopIcon } from '../shared/Icons';
import { Colors } from '../../utils/colors';
import { distanceMeters, hasCoords } from '../../utils/deliveryStatus';
import {
    bearing,
    cumulativeMeters,
    lerpAngle,
    pathAlongRoute,
    pointAtDistance,
    projectOntoRoute,
    remainingRoute,
} from '../../utils/routeGeometry';

const PAINT_EVERY_MS = 33; // ~30 fps is smooth for a marker and light on the bridge
const MIN_DRIVE_MS = 800;
const MAX_DRIVE_MS = 12000; // fixes come every ~10 s; keep moving through the gap
const FIRST_DRIVE_MS = 1500;
const JUMP_METERS = 3000; // farther than this: place the vehicle, don't drive it
const OFF_ROUTE_METERS = 60; // a fix this far from the route asks for a new one
const TURN_SMOOTHING = 0.25; // share of the remaining turn applied per frame
const TRAIL_MAX = 150;

const pick = (p) => ({ latitude: p.latitude, longitude: p.longitude });

const legHeading = (path, segment, fallback) => {
    const a = path[segment];
    const b = path[segment + 1];
    return a && b && distanceMeters(a, b) > 0.5 ? bearing(a, b) : fallback;
};

/**
 * The driver on the map, Rapido / Uber style:
 *  * a top-down vehicle that drives smoothly from one GPS fix to the next,
 *    following the road (the route's turns) rather than cutting corners,
 *    and turns to face where it's going;
 *  * the route still ahead, trimmed as the vehicle moves;
 *  * a dotted trail of where the driver has come from (this session).
 *
 * Fixes arrive every few seconds; each is animated over roughly the time
 * since the previous one, so the vehicle keeps moving instead of hopping.
 *
 * props: driver { latitude, longitude }, route [{ latitude, longitude }]
 *        (decoded polyline, may be empty), onOffRoute() — called once per
 *        route when the driver strays from it.
 */
const LiveVehicle = ({ driver, route, onOffRoute }) => {
    const [pose, setPose] = useState(() => (hasCoords(driver) ? { point: pick(driver), heading: null } : null));
    const [trail, setTrail] = useState(() => (hasCoords(driver) ? [pick(driver)] : []));

    const poseRef = useRef(pose);
    const routeRef = useRef(route);
    const lastFixAt = useRef(null);
    const frame = useRef(null);
    const offRouteReported = useRef(null);
    routeRef.current = route;

    // New GPS fix → drive there.
    const fixKey = hasCoords(driver) ? `${driver.latitude},${driver.longitude}` : '';
    useEffect(() => {
        if (!hasCoords(driver)) return;
        const target = pick(driver);
        const now = Date.now();
        const gap = lastFixAt.current ? now - lastFixAt.current : FIRST_DRIVE_MS;
        lastFixAt.current = now;

        const apply = (next) => {
            poseRef.current = next;
            setPose(next);
        };

        // Strayed from the route (detour, wrong turn): ask for a fresh one.
        const currentRoute = routeRef.current;
        if (currentRoute?.length > 1 && offRouteReported.current !== currentRoute) {
            const proj = projectOntoRoute(currentRoute, target);
            if (proj && proj.meters > OFF_ROUTE_METERS) {
                offRouteReported.current = currentRoute;
                onOffRoute?.();
            }
        }

        const start = poseRef.current;
        if (!start) {
            apply({ point: target, heading: null });
            setTrail([target]);
            return;
        }
        const straight = distanceMeters(start.point, target);
        if (straight < 1) return;
        setTrail(t => [...t, target].slice(-TRAIL_MAX));
        if (straight > JUMP_METERS) {
            cancelAnimationFrame(frame.current);
            apply({ point: target, heading: bearing(start.point, target) });
            return;
        }

        const path = pathAlongRoute(currentRoute, start.point, target);
        const cumulative = cumulativeMeters(path);
        const total = cumulative[cumulative.length - 1];
        const duration = Math.max(MIN_DRIVE_MS, Math.min(MAX_DRIVE_MS, gap));
        let lastPaint = 0;

        const step = () => {
            const ts = Date.now();
            const k = Math.min(1, (ts - now) / duration);
            if (ts - lastPaint >= PAINT_EVERY_MS || k === 1) {
                lastPaint = ts;
                const { point, segment } = pointAtDistance(path, cumulative, k * total);
                const prev = poseRef.current.heading;
                const want = legHeading(path, segment, prev ?? bearing(start.point, target));
                apply({ point, heading: prev == null ? want : lerpAngle(prev, want, TURN_SMOOTHING) });
            }
            if (k < 1) frame.current = requestAnimationFrame(step);
        };
        cancelAnimationFrame(frame.current);
        frame.current = requestAnimationFrame(step);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fixKey]);

    useEffect(() => () => cancelAnimationFrame(frame.current), []);

    const ahead = useMemo(
        () => (pose && route?.length > 1 ? remainingRoute(route, pose.point) : null),
        [route, pose],
    );
    // Off the route (fresh one on its way): draw the whole route, untrimmed.
    const routeAhead =
        ahead && ahead.offRouteMeters <= OFF_ROUTE_METERS ? ahead.path : route?.length > 1 ? route : null;

    // Before any movement, face along the route.
    const heading = pose?.heading ?? (route?.length > 1 ? bearing(route[0], route[1]) : 0);
    const trailLine = pose && trail.length > 1 ? [...trail.slice(0, -1), pose.point] : null;

    return (
        <>
            {routeAhead && (
                <>
                    <Polyline coordinates={routeAhead} strokeColor={Colors.white} strokeWidth={8} zIndex={1} />
                    <Polyline coordinates={routeAhead} strokeColor={Colors.ink} strokeWidth={4.5} zIndex={2} />
                </>
            )}

            {trailLine && (
                <Polyline
                    coordinates={trailLine}
                    strokeColor="rgba(31,138,91,0.75)"
                    strokeWidth={3}
                    lineDashPattern={[2, 8]}
                    zIndex={3}
                />
            )}

            {pose && (
                <ViewMarker
                    coordinate={pose.point}
                    rotation={heading}
                    flat
                    anchor={{ x: 0.5, y: 0.5 }}
                    zIndex={10}
                    title="Driver"
                >
                    <View style={styles.vehicle}>
                        <VehicleTopIcon width={22} />
                    </View>
                </ViewMarker>
            )}
        </>
    );
};

const styles = StyleSheet.create({
    // Padding keeps the shadow inside the marker snapshot (Android clips it).
    vehicle: {
        padding: 4,
        shadowColor: '#000',
        shadowOpacity: 0.3,
        shadowRadius: 3,
        shadowOffset: { width: 0, height: 2 },
    },
});

export default LiveVehicle;
