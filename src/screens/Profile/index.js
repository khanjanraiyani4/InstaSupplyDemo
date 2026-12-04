import React from 'react';
import { ScrollView, Text, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import PrimaryButton from '../../components/shared/PrimaryButton';
import TabHeader from '../../components/shared/TabHeader';
import { logoutStart } from '../../actions/authAction';
import styles from './style';

const initialsOf = (name, email) => {
    const source = (name || email || '?').trim();
    const parts = source.split(/\s+/).filter(Boolean);
    return ((parts[0]?.[0] ?? '') + (parts[1]?.[0] ?? '')).toUpperCase() || '?';
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

const memberSince = (iso) => {
    if (!iso) return null;
    const d = new Date(iso);
    return `${MONTHS[d.getMonth()]} ${d.getFullYear()}`;
};

const DRIVER_APPLICATION = {
    pending: { label: 'Driver application pending', bg: '#FCEFD0', fg: '#9A6A06' },
    rejected: { label: 'Driver application not approved', bg: '#FBECEA', fg: '#C0352B' },
};

const DetailRow = ({ label, value, last }) => (
    <View style={[styles.row, last && styles.rowLast]}>
        <Text style={styles.rowLabel}>{label}</Text>
        <Text style={styles.rowValue} numberOfLines={1}>
            {value || '—'}
        </Text>
    </View>
);

const Profile = () => {
    const dispatch = useDispatch();
    const { user, profile } = useSelector(state => state.auth);
    const orderCount = useSelector(state => state.order.orders.length);

    const application = profile?.role !== 'driver' ? DRIVER_APPLICATION[profile?.driver_status] : null;

    return (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <TabHeader eyebrow="Account" title="Profile" />

            <View style={styles.identity}>
                <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initialsOf(profile?.full_name, user?.email)}</Text>
                </View>
                <View style={styles.flex}>
                    <Text style={styles.name} numberOfLines={1}>
                        {profile?.full_name || 'InstaSupply customer'}
                    </Text>
                    <Text style={styles.email} numberOfLines={1}>
                        {user?.email}
                    </Text>
                    <View style={styles.badges}>
                        <Text style={styles.roleBadge}>
                            {profile?.role === 'driver' ? 'Driver' : 'Customer'}
                        </Text>
                        {!!application && (
                            <Text style={[styles.roleBadge, { backgroundColor: application.bg, color: application.fg }]}>
                                {application.label}
                            </Text>
                        )}
                    </View>
                </View>
            </View>

            <View style={styles.card}>
                <Text style={styles.cardTitle}>Account details</Text>
                <DetailRow label="Full name" value={profile?.full_name} />
                <DetailRow label="Email" value={user?.email} />
                <DetailRow label="Phone" value={profile?.phone} />
                <DetailRow label="Member since" value={memberSince(profile?.created_at)} last />
            </View>

            {orderCount > 0 && (
                <View style={[styles.card, styles.statCard]}>
                    <Text style={styles.statNumber}>{orderCount}</Text>
                    <Text style={styles.statLabel}>
                        {orderCount === 1 ? 'order placed' : 'orders placed'} with InstaSupply
                    </Text>
                </View>
            )}

            {profile?.driver_status === 'pending' && (
                <View style={[styles.card, styles.noteCard]}>
                    <Text style={styles.noteEyebrow}>For drivers</Text>
                    <Text style={styles.noteText}>
                        Your driver application is being reviewed by the InstaSupply team. Driver access
                        is switched on automatically once it's approved.
                    </Text>
                </View>
            )}

            <View style={styles.actions}>
                <PrimaryButton title="Log out" variant="ghost" onPress={() => dispatch(logoutStart())} />
            </View>
        </ScrollView>
    );
};

export default Profile;
