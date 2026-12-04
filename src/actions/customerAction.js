import * as TYPES from './types';

/**
 * Asks for location access (if not decided yet), reads the GPS position,
 * saves it with the customer's delivery address and pre-fills the cart pin.
 * force: replace the cart pin even if the customer placed it by hand
 *        ("Use my current location").
 */
export const captureCustomerLocation = ({ force = false } = {}) => {
    return { type: TYPES.CAPTURE_CUSTOMER_LOCATION, data: { force } };
};

// 'locating' | 'ready' | 'denied' | 'unavailable'
export const customerLocationStatus = (status) => {
    return { type: TYPES.CUSTOMER_LOCATION_STATUS, data: status };
};

// { address, latitude, longitude } as stored on the server
export const customerLocationSaved = (location) => {
    return { type: TYPES.CUSTOMER_LOCATION_SAVED, data: location };
};
