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
jest.mock('../src/utils/backgroundLocation', () => ({
    BACKGROUND_LOCATION_AVAILABLE: true,
    UPLOAD_MIN_INTERVAL_MS: 10000,
    UPLOAD_MIN_DISTANCE_M: 20,
    UPLOAD_HEARTBEAT_MS: 30000,
    startBackgroundLocation: jest.fn(),
    stopBackgroundLocation: jest.fn(),
}));
jest.mock('../src/api/driverApi', () => ({
    driverApi: {
        updateLocationApi: jest.fn(),
        startLocationSharingApi: jest.fn(),
        stopLocationSharingApi: jest.fn(),
    },
}));

const { trackLocation } = require('../src/saga/driverSaga');
const { requestLocationPermission, watchPosition } = require('../src/utils/location');
const { startBackgroundLocation, stopBackgroundLocation } = require('../src/utils/backgroundLocation');
const { driverApi } = require('../src/api/driverApi');

const flush = () => new Promise(r => setTimeout(r, 0));
const FIX = { latitude: 43.65, longitude: -79.38 };

describe('driver location sharing (saga)', () => {
    let emitPosition;
    beforeEach(() => {
        jest.clearAllMocks();
        requestLocationPermission.mockResolvedValue(true);
        watchPosition.mockImplementation(onPosition => {
            emitPosition = onPosition;
            return jest.fn();
        });
        startBackgroundLocation.mockResolvedValue(true);
        stopBackgroundLocation.mockResolvedValue(true);
        driverApi.stopLocationSharingApi.mockResolvedValue();
        driverApi.updateLocationApi.mockResolvedValue();
    });

    const run = () => runSaga({ dispatch: () => {}, getState: () => ({}) }, trackLocation);

    it('hands uploads to the native tracker and stops it when tracking ends', async () => {
        const expires = new Date(Date.now() + 12 * 3600e3).toISOString();
        driverApi.startLocationSharingApi.mockResolvedValue({ token: 't'.repeat(64), expires_at: expires });

        const task = run();
        await flush();
        expect(startBackgroundLocation).toHaveBeenCalledWith({ token: 't'.repeat(64), expiresAt: expires });

        emitPosition(FIX);
        await flush();
        expect(driverApi.updateLocationApi).not.toHaveBeenCalled(); // native uploads

        task.cancel();
        await flush();
        expect(stopBackgroundLocation).toHaveBeenCalled();
        expect(driverApi.stopLocationSharingApi).toHaveBeenCalled();
    });

    it('falls back to uploading from the app when native sharing cannot start', async () => {
        driverApi.startLocationSharingApi.mockRejectedValue(new Error('offline'));

        const task = run();
        await flush();
        emitPosition(FIX);
        await flush();
        expect(driverApi.updateLocationApi).toHaveBeenCalledWith(FIX);

        task.cancel();
        await flush();
        expect(stopBackgroundLocation).not.toHaveBeenCalled();
    });
});
