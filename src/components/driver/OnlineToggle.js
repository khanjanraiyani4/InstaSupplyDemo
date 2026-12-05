import React from 'react';
import { ActivityIndicator, Linking, StyleSheet, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import { setDriverOnlineStart } from '../../actions/driverAction';
import { confirmBatteryBeforeDelivery } from '../../utils/battery';
import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

/** Online / offline switch (Home + Profile). Going online asks for location access. */
const OnlineToggle = ({ style }) => {
    const dispatch = useDispatch();
    const { isOnline, togglingOnline, locationStatus } = useSelector(state => state.driver);
    const driverStatus = useSelector(state => state.auth.profile?.driver_status);

    // Going online means taking deliveries: warn first if the battery is under 20 %.
    const onToggle = async (value) => {
        if (value && !(await confirmBatteryBeforeDelivery('Go online anyway'))) return;
        dispatch(setDriverOnlineStart(value));
    };

    // New drivers can't go online until an admin approves them (the server
    // enforces this too: set_driver_online / assignment check the status).
    if (driverStatus && driverStatus !== 'approved') {
        const rejected = driverStatus === 'rejected';
        return (
            <View style={[styles.card, styles.cardOffline, style]}>
                <View style={styles.row}>
                    <View style={[styles.dot, styles.dotOffline]} />
                    <View style={styles.flex}>
                        <Text style={styles.title}>
                            {rejected ? 'Application not approved' : 'Application under review'}
                        </Text>
                        <Text style={styles.text}>
                            {rejected
                                ? "Your driver application wasn't approved. Contact InstaSupply if you think this is a mistake."
                                : "We're checking your driver account. You can go online and receive deliveries once it's approved."}
                        </Text>
                    </View>
                </View>
            </View>
        );
    }

    return (
        <View style={[styles.card, isOnline ? styles.cardOnline : styles.cardOffline, style]}>
            <View style={styles.row}>
                <View style={[styles.dot, isOnline ? styles.dotOnline : styles.dotOffline]} />
                <View style={styles.flex}>
                    <Text style={[styles.title, isOnline && styles.titleOnline]}>
                        {isOnline ? "You're online" : "You're offline"}
                    </Text>
                    <Text style={[styles.text, isOnline && styles.textOnline]}>
                        {isOnline
                            ? 'New deliveries are assigned to you automatically.'
                            : 'Go online to start receiving deliveries.'}
                    </Text>
                </View>
                {togglingOnline ? (
                    <ActivityIndicator color={isOnline ? Colors.white : Colors.ink} />
                ) : (
                    <Switch
                        value={isOnline}
                        onValueChange={onToggle}
                        trackColor={{ false: Colors.line, true: Colors.green }}
                        thumbColor={Colors.white}
                        ios_backgroundColor={Colors.line}
                        accessibilityLabel="Online"
                    />
                )}
            </View>

            {locationStatus === 'denied' && (
                <TouchableOpacity onPress={() => Linking.openSettings()} style={styles.warning} accessibilityRole="button">
                    <Text style={styles.warningText}>
                        Location access is off. Tap to open Settings and allow it.
                    </Text>
                </TouchableOpacity>
            )}
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        marginHorizontal: 16,
        marginBottom: 14,
        padding: 18,
        borderRadius: 22,
    },
    cardOnline: {
        backgroundColor: Colors.ink,
    },
    cardOffline: {
        backgroundColor: Colors.surface,
    },
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
    },
    flex: {
        flex: 1,
    },
    dot: {
        width: 12,
        height: 12,
        borderRadius: 6,
    },
    dotOnline: {
        backgroundColor: '#3DDC84',
    },
    dotOffline: {
        backgroundColor: Colors.ink3,
    },
    title: {
        fontFamily: Fonts.extraBold,
        fontSize: 18,
        letterSpacing: -0.4,
        color: Colors.ink,
    },
    titleOnline: {
        color: Colors.white,
    },
    text: {
        marginTop: 3,
        fontFamily: Fonts.medium,
        fontSize: 13.5,
        lineHeight: 19,
        color: Colors.ink2,
    },
    textOnline: {
        color: 'rgba(255,255,255,0.72)',
    },
    warning: {
        marginTop: 14,
        padding: 12,
        borderRadius: 14,
        backgroundColor: Colors.redSoft,
    },
    warningText: {
        fontFamily: Fonts.semiBold,
        fontSize: 13.5,
        lineHeight: 19,
        color: Colors.red,
    },
});

export default OnlineToggle;
