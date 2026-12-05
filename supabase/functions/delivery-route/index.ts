// Route + ETA for a delivery (driver app and customer tracking screen).
//
//   POST /functions/v1/delivery-route
//   body: { "delivery_id": "<uuid>" }
//
//   200 { "configured": false }                  no Google server key set
//   200 { "configured": true,
//         "target": "pickup" | "dropoff",        where the driver is heading
//         "dropoff": { latitude, longitude } | null,
//         "route": { polyline, durationSeconds, distanceMeters } | null }
//
// Security:
//  * The delivery is read with the CALLER's JWT, so RLS decides who may ask:
//    the assigned driver or the order's customer. Nobody else gets a route.
//  * The route starts at the driver's position stored in driver_locations
//    (server side), not at a point the app sends.
//  * GOOGLE_MAPS_SERVER_KEY is a Supabase function secret — never in the app.
//    It needs the Geocoding API and Routes API enabled.
//
// Drop-off coordinates are geocoded once from the order's address and saved
// on the delivery, so both apps can show the destination marker.

import { createClient } from 'jsr:@supabase/supabase-js@2';
import { corsHeaders, errorResponse, json } from '../_shared/http.ts';
import { requireVerifiedUser } from '../_shared/auth.ts';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const ACTIVE = ['assigned', 'picked_up', 'in_transit'];
const GOOGLE_TIMEOUT_MS = 8000;

type LatLng = { latitude: number; longitude: number };

const isLatLng = (lat: unknown, lng: unknown) =>
    typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng);

const geocode = async (address: string, key: string): Promise<LatLng | null> => {
    const url = new URL('https://maps.googleapis.com/maps/api/geocode/json');
    url.searchParams.set('address', address);
    url.searchParams.set('region', 'ca');
    url.searchParams.set('key', key);
    const res = await fetch(url, { signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS) });
    const body = await res.json();
    if (body.status !== 'OK') {
        console.warn('delivery-route: geocode status', body.status);
        return null;
    }
    const loc = body.results?.[0]?.geometry?.location;
    return isLatLng(loc?.lat, loc?.lng) ? { latitude: loc.lat, longitude: loc.lng } : null;
};

const computeRoute = async (origin: LatLng, destination: LatLng, key: string) => {
    const waypoint = (p: LatLng) => ({ location: { latLng: { latitude: p.latitude, longitude: p.longitude } } });
    const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {
        method: 'POST',
        signal: AbortSignal.timeout(GOOGLE_TIMEOUT_MS),
        headers: {
            'Content-Type': 'application/json',
            'X-Goog-Api-Key': key,
            'X-Goog-FieldMask': 'routes.duration,routes.distanceMeters,routes.polyline.encodedPolyline',
        },
        body: JSON.stringify({
            origin: waypoint(origin),
            destination: waypoint(destination),
            travelMode: 'DRIVE',
            routingPreference: 'TRAFFIC_AWARE',
        }),
    });
    const body = await res.json();
    if (!res.ok) {
        console.warn('delivery-route: routes error', res.status, body?.error?.status);
        return null;
    }
    const route = body.routes?.[0];
    if (!route?.polyline?.encodedPolyline) return null;
    return {
        polyline: route.polyline.encodedPolyline as string,
        durationSeconds: parseInt(String(route.duration ?? '0').replace('s', ''), 10) || 0,
        distanceMeters: Number(route.distanceMeters ?? 0),
    };
};

Deno.serve(async (req) => {
    if (req.method === 'OPTIONS') return new Response('ok', { headers: corsHeaders });
    if (req.method !== 'POST') return errorResponse(405, 'METHOD_NOT_ALLOWED', 'Use POST.');

    const authHeader = req.headers.get('Authorization');
    if (!authHeader) return errorResponse(401, 'UNAUTHORIZED', 'Sign in to see the route.');

    let deliveryId: unknown;
    try {
        ({ delivery_id: deliveryId } = await req.json());
    } catch {
        return errorResponse(400, 'INVALID_BODY', 'Send JSON: { "delivery_id": "<uuid>" }.');
    }
    if (typeof deliveryId !== 'string' || !UUID_RE.test(deliveryId)) {
        return errorResponse(400, 'INVALID_BODY', 'delivery_id must be a valid id.');
    }

    const url = Deno.env.get('SUPABASE_URL') ?? '';
    const userClient = createClient(url, Deno.env.get('SUPABASE_ANON_KEY') ?? '', {
        global: { headers: { Authorization: authHeader } },
        auth: { persistSession: false, autoRefreshToken: false },
    });

    // Both sign-in steps done (password + phone code), not just a valid session.
    const auth = await requireVerifiedUser(userClient, authHeader);
    if (auth.response) return auth.response;

    // RLS: visible only to the assigned driver and the order's customer.
    const { data: delivery, error: deliveryError } = await userClient
        .from('deliveries')
        .select('id, driver_id, status, pickup_latitude, pickup_longitude, dropoff_address, dropoff_latitude, dropoff_longitude')
        .eq('id', deliveryId)
        .maybeSingle();
    if (deliveryError) {
        console.error('delivery-route: delivery lookup failed', deliveryError);
        return errorResponse(500, 'INTERNAL_ERROR', 'Could not load the delivery.');
    }
    if (!delivery) return errorResponse(404, 'DELIVERY_NOT_FOUND', 'This delivery could not be found.');

    const key = Deno.env.get('GOOGLE_MAPS_SERVER_KEY') ?? '';
    if (!key) return json({ configured: false });

    const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '', {
        auth: { persistSession: false, autoRefreshToken: false },
    });

    try {
        // 1. Drop-off coordinates (geocoded once, then stored).
        let dropoff: LatLng | null = isLatLng(delivery.dropoff_latitude, delivery.dropoff_longitude)
            ? { latitude: delivery.dropoff_latitude, longitude: delivery.dropoff_longitude }
            : null;
        if (!dropoff && delivery.dropoff_address) {
            dropoff = await geocode(delivery.dropoff_address, key);
            if (dropoff) {
                const { error } = await admin
                    .from('deliveries')
                    .update({ dropoff_latitude: dropoff.latitude, dropoff_longitude: dropoff.longitude })
                    .eq('id', delivery.id);
                if (error) console.error('delivery-route: saving drop-off failed', error);
            }
        }

        // 2. Route from the driver's live position, while the delivery is active.
        const target = delivery.status === 'assigned' ? 'pickup' : 'dropoff';
        let route = null;
        if (ACTIVE.includes(delivery.status) && delivery.driver_id) {
            const { data: loc } = await admin
                .from('driver_locations')
                .select('latitude, longitude')
                .eq('driver_id', delivery.driver_id)
                .maybeSingle();
            const destination =
                target === 'pickup'
                    ? isLatLng(delivery.pickup_latitude, delivery.pickup_longitude)
                        ? { latitude: delivery.pickup_latitude, longitude: delivery.pickup_longitude }
                        : null
                    : dropoff;
            if (loc && destination) {
                route = await computeRoute({ latitude: loc.latitude, longitude: loc.longitude }, destination, key);
            }
        }

        return json({ configured: true, target, dropoff, route });
    } catch (err) {
        console.error('delivery-route: failed', err);
        return errorResponse(502, 'ROUTE_FAILED', 'Could not load the route right now.');
    }
});
