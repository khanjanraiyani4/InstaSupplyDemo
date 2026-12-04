import { runSaga } from 'redux-saga';

jest.mock('@react-native-community/geolocation', () => ({
    setRNConfiguration: jest.fn(),
    requestAuthorization: jest.fn(),
    watchPosition: jest.fn(),
    clearWatch: jest.fn(),
}));
jest.mock('../src/utils/location', () => ({
    requestLocationPermission: jest.fn(),
    watchPosition: jest.fn(),
}));
jest.mock('../src/api/driverApi', () => ({
    driverApi: {
        getDashboardApi: jest.fn(),
        setOnlineApi: jest.fn(),
        updateDeliveryStatusApi: jest.fn(),
        updateLocationApi: jest.fn(),
        getRouteApi: jest.fn(),
        subscribeToDeliveriesApi: jest.fn(),
    },
}));

const { decodePolyline } = require('../src/utils/polyline');
const {
    formatDuration,
    formatDistance,
    getCurrentDelivery,
    sortActive,
    todaySummary,
} = require('../src/utils/deliveryStatus');
const driverReducer = require('../src/reducers/driverReducer').default;
const driverSettingsReducer = require('../src/reducers/driverSettingsReducer').default;
const { requestLocationPermission } = require('../src/utils/location');
const { driverApi } = require('../src/api/driverApi');
const TYPES = require('../src/actions/types');
const driverAction = require('../src/actions/driverAction');

const delivery = (id, status, extra = {}) => ({
    id,
    status,
    assigned_at: '2026-12-05T10:00:00Z',
    order: { total_amount: 10 },
    ...extra,
});

describe('polyline', () => {
    it("decodes Google's reference polyline", () => {
        expect(decodePolyline('_p~iF~ps|U_ulLnnqC_mqNvxq`@')).toEqual([
            { latitude: 38.5, longitude: -120.2 },
            { latitude: 40.7, longitude: -120.95 },
            { latitude: 43.252, longitude: -126.453 },
        ]);
    });

    it('returns [] for empty or malformed input', () => {
        expect(decodePolyline(null)).toEqual([]);
        expect(decodePolyline('_')).toEqual([]);
    });
});

describe('delivery helpers', () => {
    const list = [
        delivery('a', 'assigned', { assigned_at: '2026-12-05T09:00:00Z' }),
        delivery('b', 'picked_up', { assigned_at: '2026-12-05T11:00:00Z' }),
        delivery('c', 'delivered', { delivered_at: new Date().toISOString(), order: { total_amount: 25.5 } }),
        delivery('d', 'cancelled'),
    ];

    it('puts picked-up deliveries first', () => {
        expect(sortActive(list).map(d => d.id)).toEqual(['b', 'a']);
    });

    it('uses the selected delivery only while it is active', () => {
        expect(getCurrentDelivery({ deliveries: list, selectedDeliveryId: 'a' }).id).toBe('a');
        expect(getCurrentDelivery({ deliveries: list, selectedDeliveryId: 'c' }).id).toBe('b');
        expect(getCurrentDelivery({ deliveries: [], selectedDeliveryId: null })).toBeNull();
    });

    it("summarises today's work", () => {
        expect(todaySummary(list)).toEqual({ delivered: 1, active: 2, value: 25.5 });
    });

    it('formats ETA parts', () => {
        expect(formatDuration(30)).toBe('1 min');
        expect(formatDuration(3900)).toBe('1 h 5 min');
        expect(formatDistance(850)).toBe('850 m');
        expect(formatDistance(4321)).toBe('4.3 km');
    });
});

describe('driver reducers', () => {
    it('keeps the selection only if the delivery still exists', () => {
        let state = driverReducer(undefined, driverAction.selectDelivery('x'));
        state = driverReducer(state, driverAction.getDriverDashboardSuccess({ isOnline: true, deliveries: [delivery('y', 'assigned')] }));
        expect(state.selectedDeliveryId).toBeNull();
        expect(state.isOnline).toBe(true);
    });

    it('merges geocoded drop-off coordinates from the route', () => {
        let state = driverReducer(undefined, driverAction.getDriverDashboardSuccess({
            isOnline: true,
            deliveries: [delivery('y', 'assigned', { dropoff: { address: '1 King St' } })],
        }));
        state = driverReducer(state, driverAction.getDeliveryRouteSuccess({
            deliveryId: 'y', configured: true, dropoff: { latitude: 43.6, longitude: -79.3 },
        }));
        expect(state.deliveries[0].dropoff).toEqual({ address: '1 King St', latitude: 43.6, longitude: -79.3 });
    });

    it('resets on session stop and ignores unknown settings', () => {
        const state = driverReducer({ ...driverReducer(undefined, { type: 'X' }), isOnline: true }, driverAction.driverSessionStop());
        expect(state.isOnline).toBe(false);
        const settings = driverSettingsReducer(undefined, driverAction.setDriverSetting('evil', true));
        expect(settings).toEqual({ newDeliveryAlerts: true, vibrate: true });
        expect(driverSettingsReducer(settings, driverAction.setDriverSetting('vibrate', false)).vibrate).toBe(false);
    });
});

describe('going online (saga)', () => {
    const driverSaga = require('../src/saga/driverSaga').default;
    const findWorker = (type) => {
        const { value } = driverSaga().next();
        return value.payload.find(e => e.payload?.args?.[0] === type).payload.args[1];
    };
    const setOnline = findWorker(TYPES.SET_DRIVER_ONLINE_START);
    const run = async (action) => {
        const dispatched = [];
        await runSaga({ dispatch: a => dispatched.push(a), getState: () => ({}) }, setOnline, action).toPromise();
        return dispatched;
    };

    beforeEach(() => jest.clearAllMocks());

    it('refuses to go online without location access', async () => {
        requestLocationPermission.mockResolvedValue(false);
        const actions = await run(driverAction.setDriverOnlineStart(true));
        expect(driverApi.setOnlineApi).not.toHaveBeenCalled();
        expect(actions.find(a => a.type === TYPES.SET_DRIVER_ONLINE_FAIL).error).toMatch(/location access/);
    });

    it('goes online when allowed and reloads the dashboard', async () => {
        requestLocationPermission.mockResolvedValue(true);
        driverApi.setOnlineApi.mockResolvedValue(true);
        const actions = await run(driverAction.setDriverOnlineStart(true));
        expect(driverApi.setOnlineApi).toHaveBeenCalledWith(true);
        expect(actions.map(a => a.type)).toEqual([TYPES.SET_DRIVER_ONLINE_SUCCESS, TYPES.GET_DRIVER_DASHBOARD_START]);
    });

    it('going offline needs no permission', async () => {
        driverApi.setOnlineApi.mockResolvedValue(false);
        await run(driverAction.setDriverOnlineStart(false));
        expect(requestLocationPermission).not.toHaveBeenCalled();
        expect(driverApi.setOnlineApi).toHaveBeenCalledWith(false);
    });
});
