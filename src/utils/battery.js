import { Alert, NativeEventEmitter, NativeModules } from 'react-native';

/**
 * Battery level + low-power mode from our own native module (no library):
 * BatteryStatus.swift on iOS, BatteryStatusModule.kt on Android.
 *
 * Status shape: { level: 0..1 | null (unknown, e.g. iOS Simulator), isCharging, isLowPowerMode }
 */
const Native = NativeModules.BatteryStatus;
const EVENT = 'BatteryStatusChanged';

export const BATTERY_AVAILABLE = !!Native;

/** Warn the driver below this level (the brief: "under 20%"). */
export const LOW_BATTERY_LEVEL = 0.2;

export const normalizeBatteryStatus = (raw) => {
    if (!raw) return null;
    const level = typeof raw.level === 'number' && raw.level >= 0 && raw.level <= 1 ? raw.level : null;
    return { level, isCharging: !!raw.isCharging, isLowPowerMode: !!raw.isLowPowerMode };
};

/** Current status, or null when the module isn't available. */
export const getBatteryStatus = async () => {
    if (!Native) return null;
    return normalizeBatteryStatus(await Native.getStatus());
};

/** Calls `onChange(status)` whenever level, charging or low-power mode changes. Returns unsubscribe. */
export const subscribeToBattery = (onChange) => {
    if (!Native) return () => {};
    const emitter = new NativeEventEmitter(Native);
    const sub = emitter.addListener(EVENT, raw => onChange(normalizeBatteryStatus(raw)));
    return () => sub.remove();
};

export const batteryPercent = (status) => (status?.level == null ? null : Math.round(status.level * 100));

/**
 * What to tell the driver, or null when the battery is fine / unknown.
 *  severity 'low'  — under 20 %: warn before a delivery
 *  severity 'info' — battery is fine but low-power mode is on (it can slow
 *                    background location updates the customer relies on)
 */
export const getBatteryWarning = (status) => {
    if (!status) return null;
    const percent = batteryPercent(status);
    const lowPowerNote = status.isLowPowerMode
        ? ' Low-power mode is on, which can delay the location updates your customer sees.'
        : '';

    if (status.level != null && status.level < LOW_BATTERY_LEVEL) {
        return {
            severity: 'low',
            percent,
            title: `Battery at ${percent}%`,
            message:
                (status.isCharging
                    ? "Your phone is charging, but it's still low. "
                    : 'Charge your phone before you start this delivery. ') +
                "If it dies, your customer can't track you and you can't mark the order delivered." +
                lowPowerNote,
        };
    }
    if (status.isLowPowerMode) {
        return {
            severity: 'info',
            percent,
            title: 'Low-power mode is on',
            message: 'It can delay the location updates your customer sees. Turn it off while delivering if you can.',
        };
    }
    return null;
};

/**
 * Before the driver takes on delivery work (going online, starting a pickup):
 * if the battery is under 20 %, ask whether to continue. Resolves true to go
 * ahead. Never blocks when the battery can't be read.
 */
export const confirmBatteryBeforeDelivery = async (continueLabel = 'Continue anyway') => {
    let status = null;
    try {
        status = await getBatteryStatus();
    } catch (_) {
        return true;
    }
    const warning = getBatteryWarning(status);
    if (warning?.severity !== 'low') return true;

    return new Promise(resolve => {
        Alert.alert(
            warning.title,
            warning.message,
            [
                { text: 'Not now', style: 'cancel', onPress: () => resolve(false) },
                { text: continueLabel, onPress: () => resolve(true) },
            ],
            { cancelable: true, onDismiss: () => resolve(false) },
        );
    });
};
