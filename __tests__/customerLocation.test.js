import { runSaga } from 'redux-saga';

jest.mock('../src/utils/location', () => ({
    CUSTOMER_RATIONALE: {},
    requestLocationPermission: jest.fn(),
    getCurrentPosition: jest.fn(),
}));
jest.mock('../src/api/customerApi', () => ({
    customerApi: { getSavedLocationApi: jest.fn(), saveLocationApi: jest.fn() },
}));

const { requestLocationPermission, getCurrentPosition } = require('../src/utils/location');
const { customerApi } = require('../src/api/customerApi');
const { captureCustomerLocation } = require('../src/saga/customerSaga');
const { getArrivalState } = require('../src/utils/deliveryStatus');
const cartReducer = require('../src/reducers/cartReducer').default;
const TYPES = require('../src/actions/types');

const GPS = { latitude: 43.6532, longitude: -79.3832, accuracy: 5 };

const run = async (state, action = { type: TYPES.CAPTURE_CUSTOMER_LOCATION, data: {} }) => {
    const dispatched = [];
    await runSaga({ dispatch: a => dispatched.push(a), getState: () => state }, captureCustomerLocation, action).toPromise();
    return dispatched;
};
const customer = (cart = {}) => ({
    auth: { profile: { role: 'customer' } },
    cart: { deliveryAddress: '', deliveryLocation: null, ...cart },
});
const ofType = (actions, type) => actions.filter(a => a.type === type);

beforeEach(() => {
    jest.clearAllMocks();
    customerApi.getSavedLocationApi.mockResolvedValue(null);
    customerApi.saveLocationApi.mockResolvedValue({ address: null, ...GPS });
    requestLocationPermission.mockResolvedValue(true);
    getCurrentPosition.mockResolvedValue(GPS);
});

describe('customer location at signup / login', () => {
    it('asks for permission, pins the cart at the GPS position and saves it', async () => {
        const actions = await run(customer());
        expect(requestLocationPermission).toHaveBeenCalled();
        expect(ofType(actions, TYPES.SET_DELIVERY_LOCATION).pop().data).toEqual({
            latitude: GPS.latitude,
            longitude: GPS.longitude,
            source: 'gps',
        });
        expect(customerApi.saveLocationApi).toHaveBeenCalledWith(GPS);
        expect(ofType(actions, TYPES.CUSTOMER_LOCATION_STATUS).pop().data).toBe('ready');
    });

    it('does nothing for drivers', async () => {
        const actions = await run({ auth: { profile: { role: 'driver' } }, cart: {} });
        expect(actions).toEqual([]);
        expect(requestLocationPermission).not.toHaveBeenCalled();
    });

    it('denied: uses the saved address and pin, saves nothing', async () => {
        requestLocationPermission.mockResolvedValue(false);
        customerApi.getSavedLocationApi.mockResolvedValue({ address: '1 Yonge St', latitude: 43.64, longitude: -79.37 });
        const actions = await run(customer());
        expect(ofType(actions, TYPES.SET_DELIVERY_ADDRESS).pop().data).toBe('1 Yonge St');
        expect(ofType(actions, TYPES.SET_DELIVERY_LOCATION).pop().data.source).toBe('saved');
        expect(ofType(actions, TYPES.CUSTOMER_LOCATION_STATUS).pop().data).toBe('denied');
        expect(customerApi.saveLocationApi).not.toHaveBeenCalled();
    });

    it('never moves a pin the customer placed by hand, unless asked', async () => {
        const cart = { deliveryAddress: 'Site A', deliveryLocation: { latitude: 1, longitude: 2, source: 'pin' } };
        let actions = await run(customer(cart));
        expect(ofType(actions, TYPES.SET_DELIVERY_LOCATION)).toEqual([]);
        expect(ofType(actions, TYPES.SET_DELIVERY_ADDRESS)).toEqual([]);

        actions = await run(customer(cart), { type: TYPES.CAPTURE_CUSTOMER_LOCATION, data: { force: true } });
        expect(ofType(actions, TYPES.SET_DELIVERY_LOCATION).pop().data.source).toBe('gps');
    });

    it('GPS failure is reported, not thrown', async () => {
        getCurrentPosition.mockRejectedValue(new Error('timeout'));
        const actions = await run(customer());
        expect(ofType(actions, TYPES.CUSTOMER_LOCATION_STATUS).pop().data).toBe('unavailable');
    });
});

describe('cart pin', () => {
    it('a new pin starts a new checkout and survives clearing the cart', () => {
        let state = cartReducer(undefined, { type: TYPES.SET_CHECKOUT_REQUEST_ID, data: 'r1' });
        state = cartReducer(state, { type: TYPES.SET_DELIVERY_LOCATION, data: { latitude: 1, longitude: 2, source: 'pin' } });
        expect(state.checkoutRequestId).toBeNull();
        state = cartReducer(state, { type: TYPES.CLEAR_CART });
        expect(state.deliveryLocation).toEqual({ latitude: 1, longitude: 2, source: 'pin' });
    });
});

describe('getArrivalState', () => {
    const pin = { latitude: 43.6532, longitude: -79.3832 };
    const north = (m) => ({ latitude: pin.latitude + m / 111320, longitude: pin.longitude });

    it('only after pickup', () => {
        expect(getArrivalState({ status: 'assigned', driver: north(10), dropoff: pin })).toBeNull();
    });
    it('needs both points', () => {
        expect(getArrivalState({ status: 'picked_up', driver: null, dropoff: pin })).toBeNull();
    });
    it('arrived within 100 m, approaching within 1 km or 3 min', () => {
        expect(getArrivalState({ status: 'picked_up', driver: north(50), dropoff: pin }).state).toBe('arrived');
        expect(getArrivalState({ status: 'in_transit', driver: north(600), dropoff: pin }).state).toBe('approaching');
        expect(getArrivalState({ status: 'picked_up', driver: north(3000), dropoff: pin }).state).toBe('on_the_way');
        expect(
            getArrivalState({ status: 'picked_up', driver: north(3000), dropoff: pin, routeSeconds: 150 }).state,
        ).toBe('approaching');
    });
});
