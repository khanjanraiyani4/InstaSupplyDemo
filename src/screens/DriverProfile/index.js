import React from 'react';
import { Linking, ScrollView, Switch, Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import OnlineToggle from '../../components/driver/OnlineToggle';
import PrimaryButton from '../../components/shared/PrimaryButton';
import TabHeader from '../../components/shared/TabHeader';
import { logoutStart } from '../../actions/authAction';
import { setDriverSetting } from '../../actions/driverAction';
import { Colors } from '../../utils/colors';
import profileStyles from '../Profile/style';
import styles from './style';

const initialsOf = (name, email) => {
    const parts = (name || email || '?').trim().split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
};

const memberSince = (iso) => {
    if (!iso) return null;
    return new Date(iso).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
};

const LOCATION_LABEL = {
    tracking: 'Sharing',
    off: 'Off (offline)',
    denied: 'Not allowed',
    error: 'Unavailable',
};

const DetailRow = ({ label, value, last }) => (
    <View style={[profileStyles.row, last && profileStyles.rowLast]}>
        <Text style={profileStyles.rowLabel}>{label}</Text>
        <Text style={profileStyles.rowValue} numberOfLines={1}>
            {value || '—'}
        </Text>
    </View>
);

const ToggleRow = ({ label, hint, value, onChange, disabled, last }) => (
    <View style={[profileStyles.row, styles.toggleRow, last && profileStyles.rowLast]}>
        <View style={styles.flex}>
            <Text style={styles.toggleLabel}>{label}</Text>
            {!!hint && <Text style={styles.toggleHint}>{hint}</Text>}
        </View>
        <Switch
            value={value}
            onValueChange={onChange}
            disabled={disabled}
            trackColor={{ false: Colors.line, true: Colors.green }}
            thumbColor={Colors.white}
            ios_backgroundColor={Colors.line}
            accessibilityLabel={label}
        />
    </View>
);

/** Driver Profile: details, availability, settings, notifications, logout. */
const DriverProfile = () => {
    const dispatch = useDispatch();
    const { user, profile } = useSelector(state => state.auth);
    const { isOnline, locationStatus, deliveries } = useSelector(state => state.driver);
    const settings = useSelector(state => state.driverSettings);
    const delivered = deliveries.filter(d => d.status === 'delivered').length;

    return (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <TabHeader eyebrow="Account" title="Profile" />

            <View style={profileStyles.identity}>
                <View style={profileStyles.avatar}>
                    <Text style={profileStyles.avatarText}>{initialsOf(profile?.full_name, user?.email)}</Text>
                </View>
                <View style={profileStyles.flex}>
                    <Text style={profileStyles.name} numberOfLines={1}>
                        {profile?.full_name || 'InstaSupply driver'}
                    </Text>
                    <Text style={profileStyles.email} numberOfLines={1}>
                        {user?.email}
                    </Text>
                    <View style={profileStyles.badges}>
                        <Text style={profileStyles.roleBadge}>Driver</Text>
                        <Text style={[profileStyles.roleBadge, isOnline ? styles.badgeOnline : styles.badgeOffline]}>
                            {isOnline ? 'Online' : 'Offline'}
                        </Text>
                    </View>
                </View>
            </View>

            <Text style={styles.sectionTitle}>Availability</Text>
            <OnlineToggle />

            <View style={profileStyles.card}>
                <Text style={profileStyles.cardTitle}>Driver details</Text>
                <DetailRow label="Full name" value={profile?.full_name} />
                <DetailRow label="Email" value={user?.email} />
                <DetailRow label="Phone" value={profile?.phone} />
                <DetailRow label="Deliveries completed" value={String(delivered)} />
                <DetailRow label="Driver since" value={memberSince(profile?.created_at)} last />
            </View>

            <View style={profileStyles.card}>
                <Text style={profileStyles.cardTitle}>Notifications</Text>
                <ToggleRow
                    label="New delivery alerts"
                    hint="Show a banner when a delivery is assigned to you."
                    value={settings.newDeliveryAlerts}
                    onChange={v => dispatch(setDriverSetting('newDeliveryAlerts', v))}
                />
                <ToggleRow
                    label="Vibrate"
                    hint="Vibrate with new delivery alerts."
                    value={settings.vibrate}
                    disabled={!settings.newDeliveryAlerts}
                    onChange={v => dispatch(setDriverSetting('vibrate', v))}
                    last
                />
            </View>

            <View style={profileStyles.card}>
                <Text style={profileStyles.cardTitle}>Settings</Text>
                <TouchableOpacity
                    style={profileStyles.row}
                    onPress={() => Linking.openSettings()}
                    accessibilityRole="button"
                >
                    <Text style={profileStyles.rowLabel}>Location sharing</Text>
                    <Text style={[profileStyles.rowValue, locationStatus === 'denied' && styles.warn]}>
                        {LOCATION_LABEL[locationStatus] ?? '—'} ›
                    </Text>
                </TouchableOpacity>
                <View style={[profileStyles.row, profileStyles.rowLast]}>
                    <Text style={styles.settingNote}>
                        Your location is shared only while you're online or have an active delivery, and only
                        with the customer you're delivering to.
                    </Text>
                </View>
            </View>

            <View style={profileStyles.actions}>
                <PrimaryButton title="Log out" variant="ghost" onPress={() => dispatch(logoutStart())} />
            </View>
        </ScrollView>
    );
};

export default DriverProfile;
