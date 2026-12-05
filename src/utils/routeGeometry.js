/**
 * Geometry for the live vehicle on the tracking map: snapping a GPS fix onto
 * the driving route, walking along it, and heading for the vehicle icon.
 * Distances use a local flat-earth approximation — accurate to well under a
 * metre over the few kilometres a delivery route spans.
 */
import { distanceMeters } from './deliveryStatus';

const rad = (x) => (x * Math.PI) / 180;
const deg = (x) => (x * 180) / Math.PI;

/** Compass bearing from a to b, 0–360° (0 = north, 90 = east). */
export const bearing = (a, b) => {
    const lat1 = rad(a.latitude);
    const lat2 = rad(b.latitude);
    const dLng = rad(b.longitude - a.longitude);
    const y = Math.sin(dLng) * Math.cos(lat2);
    const x = Math.cos(lat1) * Math.sin(lat2) - Math.sin(lat1) * Math.cos(lat2) * Math.cos(dLng);
    return (deg(Math.atan2(y, x)) + 360) % 360;
};

/** Turns `from` toward `to` by `t` (0–1) the short way round. */
export const lerpAngle = (from, to, t) => {
    const diff = ((to - from + 540) % 360) - 180;
    return (from + diff * t + 360) % 360;
};

export const lerpPoint = (a, b, t) => ({
    latitude: a.latitude + (b.latitude - a.latitude) * t,
    longitude: a.longitude + (b.longitude - a.longitude) * t,
});

/**
 * Closest point of the route to p.
 * Returns { index, t, point, meters } — the point lies on segment
 * route[index] → route[index + 1] at fraction t; meters = distance from p.
 * null when the route has fewer than 2 points.
 */
export const projectOntoRoute = (route, p) => {
    if (!route || route.length < 2 || !p) return null;
    const kx = Math.cos(rad(p.latitude)); // longitude shrink at this latitude
    let best = null;
    for (let i = 0; i < route.length - 1; i++) {
        const a = route[i];
        const b = route[i + 1];
        const dx = (b.longitude - a.longitude) * kx;
        const dy = b.latitude - a.latitude;
        const len2 = dx * dx + dy * dy;
        let t = 0;
        if (len2 > 0) {
            t = (((p.longitude - a.longitude) * kx) * dx + (p.latitude - a.latitude) * dy) / len2;
            t = Math.max(0, Math.min(1, t));
        }
        const ex = (a.longitude + (b.longitude - a.longitude) * t - p.longitude) * kx;
        const ey = a.latitude + (b.latitude - a.latitude) * t - p.latitude;
        const d2 = ex * ex + ey * ey;
        if (!best || d2 < best.d2) best = { index: i, t, d2 };
    }
    const point = lerpPoint(route[best.index], route[best.index + 1], best.t);
    return { index: best.index, t: best.t, point, meters: distanceMeters(point, p) };
};

/** Position along the route as one number (segment index + fraction). */
const progressOf = (proj) => proj.index + proj.t;

/**
 * The path the vehicle should drive from `from` to `to`: along the route
 * (following its turns) when both points are on it and `to` is ahead,
 * otherwise a straight line.
 */
export const pathAlongRoute = (route, from, to, snapMeters = 40) => {
    const a = projectOntoRoute(route, from);
    const b = projectOntoRoute(route, to);
    if (!a || !b || a.meters > snapMeters || b.meters > snapMeters || progressOf(b) < progressOf(a)) {
        return [from, to];
    }
    const middle = route.slice(a.index + 1, b.index + 1);
    return [from, ...middle, to];
};

/** Cumulative distance (m) at each point of a path. */
export const cumulativeMeters = (path) => {
    const out = [0];
    for (let i = 1; i < path.length; i++) out.push(out[i - 1] + distanceMeters(path[i - 1], path[i]));
    return out;
};

/**
 * Point `meters` along a path (with its cumulative distances).
 * Returns { point, segment } — segment is the index of the leg it is on.
 */
export const pointAtDistance = (path, cumulative, meters) => {
    const total = cumulative[cumulative.length - 1];
    if (path.length < 2 || total <= 0) return { point: path[path.length - 1], segment: 0 };
    const m = Math.max(0, Math.min(total, meters));
    let i = 1;
    while (i < cumulative.length - 1 && cumulative[i] < m) i++;
    const legLength = cumulative[i] - cumulative[i - 1];
    const t = legLength > 0 ? (m - cumulative[i - 1]) / legLength : 1;
    return { point: lerpPoint(path[i - 1], path[i], t), segment: i - 1 };
};

/** The part of the route still ahead of p (starts at p's snapped point). */
export const remainingRoute = (route, p) => {
    const proj = projectOntoRoute(route, p);
    if (!proj) return { path: route ?? [], offRouteMeters: Infinity };
    return { path: [proj.point, ...route.slice(proj.index + 1)], offRouteMeters: proj.meters };
};
