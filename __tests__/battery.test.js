const mockListeners = [];
const mockNative = { getStatus: jest.fn(), addListener: jest.fn(), removeListeners: jest.fn() };

jest.mock('react-native', () => ({
    NativeModules: { BatteryStatus: mockNative },
    NativeEventEmitter: jest.fn().mockImplementation(() => ({
        addListener: (event, cb) => {
            const sub = { event, cb, remove: jest.fn() };
            mockListeners.push(sub);
            return sub;
        },
    })),
    Alert: { alert: jest.fn() },
}));

const { Alert } = require('react-native');
const {
    LOW_BATTERY_LEVEL,
    batteryPercent,
    confirmBatteryBeforeDelivery,
    getBatteryStatus,
    getBatteryWarning,
    normalizeBatteryStatus,
    subscribeToBattery,
} = require('../src/utils/battery');

const status = (level, extra = {}) => ({ level, isCharging: false, isLowPowerMode: false, ...extra });

beforeEach(() => {
    jest.clearAllMocks();
    mockListeners.length = 0;
});

describe('normalizeBatteryStatus', () => {
    it('keeps a valid level and coerces flags', () => {
        expect(normalizeBatteryStatus({ level: 0.42, isCharging: 1, isLowPowerMode: 0 })).toEqual(status(0.42, { isCharging: true }));
    });

    it('treats -1 (iOS Simulator / unknown) and out-of-range values as unknown', () => {
        expect(normalizeBatteryStatus({ level: -1 }).level).toBeNull();
        expect(normalizeBatteryStatus({ level: 1.5 }).level).toBeNull();
        expect(normalizeBatteryStatus({}).level).toBeNull();
        expect(normalizeBatteryStatus(null)).toBeNull();
    });
});

describe('getBatteryWarning', () => {
    it('warns under 20 %', () => {
        const w = getBatteryWarning(status(0.15));
        expect(w).toMatchObject({ severity: 'low', percent: 15, title: 'Battery at 15%' });
        expect(w.message).toMatch(/Charge your phone/);
    });

    it('does not warn at exactly 20 % or above', () => {
        expect(LOW_BATTERY_LEVEL).toBe(0.2);
        expect(getBatteryWarning(status(0.2))).toBeNull();
        expect(getBatteryWarning(status(0.9))).toBeNull();
    });

    it('still warns while charging, with charging copy', () => {
        const w = getBatteryWarning(status(0.1, { isCharging: true }));
        expect(w.severity).toBe('low');
        expect(w.message).toMatch(/charging, but it's still low/);
    });

    it('mentions low-power mode in the low-battery warning', () => {
        expect(getBatteryWarning(status(0.05, { isLowPowerMode: true })).message).toMatch(/Low-power mode is on/);
    });

    it('gives an info notice for low-power mode with a healthy battery', () => {
        expect(getBatteryWarning(status(0.8, { isLowPowerMode: true }))).toMatchObject({ severity: 'info' });
    });

    it('stays quiet when the level is unknown', () => {
        expect(getBatteryWarning(status(null))).toBeNull();
        expect(getBatteryWarning(null)).toBeNull();
    });

    it('rounds the percentage', () => {
        expect(batteryPercent(status(0.196))).toBe(20);
        expect(batteryPercent(status(null))).toBeNull();
    });
});

describe('native bridge', () => {
    it('reads and normalizes the native status', async () => {
        mockNative.getStatus.mockResolvedValue({ level: 0.5, isCharging: true, isLowPowerMode: false });
        await expect(getBatteryStatus()).resolves.toEqual(status(0.5, { isCharging: true }));
    });

    it('forwards change events and unsubscribes', () => {
        const onChange = jest.fn();
        const unsubscribe = subscribeToBattery(onChange);

        expect(mockListeners[0].event).toBe('BatteryStatusChanged');
        mockListeners[0].cb({ level: 0.12, isCharging: false, isLowPowerMode: true });
        expect(onChange).toHaveBeenCalledWith(status(0.12, { isLowPowerMode: true }));

        unsubscribe();
        expect(mockListeners[0].remove).toHaveBeenCalled();
    });
});

describe('confirmBatteryBeforeDelivery', () => {
    const pressButton = (label) => {
        const [, , buttons] = Alert.alert.mock.calls[0];
        buttons.find(b => b.text === label).onPress();
    };

    it('goes ahead without asking when the battery is fine', async () => {
        mockNative.getStatus.mockResolvedValue({ level: 0.8 });
        await expect(confirmBatteryBeforeDelivery()).resolves.toBe(true);
        expect(Alert.alert).not.toHaveBeenCalled();
    });

    it('goes ahead when the battery cannot be read', async () => {
        mockNative.getStatus.mockRejectedValue(new Error('boom'));
        await expect(confirmBatteryBeforeDelivery()).resolves.toBe(true);
        expect(Alert.alert).not.toHaveBeenCalled();
    });

    it('asks under 20 % and continues when the driver accepts', async () => {
        mockNative.getStatus.mockResolvedValue({ level: 0.1 });
        const result = confirmBatteryBeforeDelivery('Go online anyway');
        await new Promise(setImmediate);
        expect(Alert.alert.mock.calls[0][0]).toBe('Battery at 10%');
        pressButton('Go online anyway');
        await expect(result).resolves.toBe(true);
    });

    it('stops when the driver picks "Not now"', async () => {
        mockNative.getStatus.mockResolvedValue({ level: 0.1 });
        const result = confirmBatteryBeforeDelivery();
        await new Promise(setImmediate);
        pressButton('Not now');
        await expect(result).resolves.toBe(false);
    });
});
