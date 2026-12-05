import {
    bearing,
    cumulativeMeters,
    lerpAngle,
    pathAlongRoute,
    pointAtDistance,
    projectOntoRoute,
    remainingRoute,
} from '../src/utils/routeGeometry';
import { distanceMeters } from '../src/utils/deliveryStatus';

// An L-shaped route in Toronto: north up Yonge, then east along Bloor.
const A = { latitude: 43.6532, longitude: -79.3832 };
const B = { latitude: 43.6632, longitude: -79.3832 }; // ~1.1 km north of A
const C = { latitude: 43.6632, longitude: -79.3732 }; // ~800 m east of B
const ROUTE = [A, B, C];

describe('routeGeometry', () => {
    it('bearing: north, east, south, west', () => {
        expect(bearing(A, B)).toBeCloseTo(0, 0);
        expect(bearing(B, C)).toBeCloseTo(90, 0);
        expect(bearing(B, A)).toBeCloseTo(180, 0);
        expect(bearing(C, B)).toBeCloseTo(270, 0);
    });

    it('lerpAngle turns the short way across north', () => {
        expect(lerpAngle(350, 10, 0.5)).toBeCloseTo(0, 5);
        expect(lerpAngle(10, 350, 0.5)).toBeCloseTo(0, 5);
        expect(lerpAngle(90, 180, 0.5)).toBeCloseTo(135, 5);
    });

    it('projectOntoRoute snaps a nearby point onto the right segment', () => {
        const nearFirstLeg = { latitude: 43.658, longitude: -79.3834 }; // ~16 m west of Yonge
        const proj = projectOntoRoute(ROUTE, nearFirstLeg);
        expect(proj.index).toBe(0);
        expect(proj.meters).toBeLessThan(25);
        expect(proj.point.longitude).toBeCloseTo(-79.3832, 6);
    });

    it('pathAlongRoute follows the corner instead of cutting it', () => {
        const from = { latitude: 43.66, longitude: -79.3832 }; // on Yonge
        const to = { latitude: 43.6632, longitude: -79.378 }; // on Bloor
        const path = pathAlongRoute(ROUTE, from, to);
        expect(path).toEqual([from, B, to]);
    });

    it('pathAlongRoute goes straight when off the route or going backwards', () => {
        const offRoute = { latitude: 43.66, longitude: -79.37 };
        expect(pathAlongRoute(ROUTE, A, offRoute)).toEqual([A, offRoute]);
        const ahead = { latitude: 43.66, longitude: -79.3832 };
        const behind = { latitude: 43.655, longitude: -79.3832 };
        expect(pathAlongRoute(ROUTE, ahead, behind)).toEqual([ahead, behind]);
        expect(pathAlongRoute([], A, B)).toEqual([A, B]);
    });

    it('pointAtDistance walks along a multi-leg path', () => {
        const cumulative = cumulativeMeters(ROUTE);
        const firstLeg = distanceMeters(A, B);
        expect(cumulative[1]).toBeCloseTo(firstLeg, 3);

        const mid = pointAtDistance(ROUTE, cumulative, firstLeg / 2);
        expect(mid.segment).toBe(0);
        expect(mid.point.latitude).toBeCloseTo(43.6582, 4);

        const onSecond = pointAtDistance(ROUTE, cumulative, firstLeg + 100);
        expect(onSecond.segment).toBe(1);
        expect(onSecond.point.latitude).toBeCloseTo(B.latitude, 6);

        expect(pointAtDistance(ROUTE, cumulative, 1e9).point).toEqual(C);
    });

    it('remainingRoute trims the part already driven', () => {
        const p = { latitude: 43.66, longitude: -79.3832 };
        const { path, offRouteMeters } = remainingRoute(ROUTE, p);
        expect(offRouteMeters).toBeLessThan(1);
        expect(path).toHaveLength(3);
        expect(path[1]).toEqual(B);
        expect(path[2]).toEqual(C);
    });
});
