/* eslint-disable no-bitwise -- the polyline format is bit-packed */
/**
 * Decodes a Google encoded polyline (Routes API `encodedPolyline`) into
 * [{ latitude, longitude }] for react-native-maps <Polyline>.
 */
export const decodePolyline = (encoded) => {
    if (!encoded || typeof encoded !== 'string') return [];
    const points = [];
    let index = 0;
    let lat = 0;
    let lng = 0;

    while (index < encoded.length) {
        for (const axis of ['lat', 'lng']) {
            let result = 0;
            let shift = 0;
            let byte;
            do {
                if (index >= encoded.length) return points; // malformed input
                byte = encoded.charCodeAt(index++) - 63;
                result |= (byte & 0x1f) << shift;
                shift += 5;
            } while (byte >= 0x20);
            const delta = result & 1 ? ~(result >> 1) : result >> 1;
            if (axis === 'lat') lat += delta;
            else lng += delta;
        }
        points.push({ latitude: lat / 1e5, longitude: lng / 1e5 });
    }
    return points;
};
