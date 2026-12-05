import React, { useEffect, useState } from 'react';
import { AppState, StyleSheet, Text, View } from 'react-native';

import { AlertIcon } from '../shared/Icons';
import { getBatteryStatus, getBatteryWarning, subscribeToBattery } from '../../utils/battery';
import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

/** Live battery status from the native module; null until read / when unavailable. */
export const useBatteryStatus = () => {
    const [status, setStatus] = useState(null);

    useEffect(() => {
        let alive = true;
        const refresh = () =>
            getBatteryStatus()
                .then(s => alive && setStatus(s))
                .catch(() => null);

        refresh();
        const unsubscribe = subscribeToBattery(s => alive && setStatus(s));
        // Re-read on return to the app (events aren't delivered while suspended).
        const appState = AppState.addEventListener('change', next => next === 'active' && refresh());

        return () => {
            alive = false;
            unsubscribe();
            appState.remove();
        };
    }, []);

    return status;
};

/** Banner on the driver screens: under 20 % (red) or low-power mode (amber). */
const BatteryWarning = ({ style }) => {
    const warning = getBatteryWarning(useBatteryStatus());
    if (!warning) return null;
    const low = warning.severity === 'low';

    return (
        <View style={[styles.banner, low ? styles.low : styles.info, style]} accessibilityLiveRegion="polite">
            <AlertIcon />
            <View style={styles.flex}>
                <Text style={styles.title}>{low ? `Low battery · ${warning.percent}%` : warning.title}</Text>
                <Text style={styles.text}>{warning.message}</Text>
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    banner: {
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        paddingVertical: 14,
        paddingHorizontal: 16,
        borderRadius: 18,
        marginBottom: 14,
    },
    low: {
        backgroundColor: Colors.redSoft,
    },
    info: {
        backgroundColor: '#FCEFD0',
    },
    flex: {
        flex: 1,
    },
    title: {
        fontFamily: Fonts.extraBold,
        fontSize: 14,
        color: Colors.ink,
    },
    text: {
        marginTop: 2,
        fontFamily: Fonts.medium,
        fontSize: 13,
        lineHeight: 18,
        color: Colors.ink,
    },
});

export default BatteryWarning;
