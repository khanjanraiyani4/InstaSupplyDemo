import React, { useMemo } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import FormBanner from '../../components/auth/FormBanner';
import BatteryWarning from '../../components/driver/BatteryWarning';
import DeliveryCard from '../../components/driver/DeliveryCard';
import OnlineToggle from '../../components/driver/OnlineToggle';
import EmptyState from '../../components/shared/EmptyState';
import TabHeader from '../../components/shared/TabHeader';
import { TruckIcon } from '../../components/shared/Icons';
import { getDriverDashboardStart } from '../../actions/driverAction';
import { Colors } from '../../utils/colors';
import { formatPrice } from '../../utils/money';
import { sortActive, todaySummary } from '../../utils/deliveryStatus';
import styles from './style';

const Stat = ({ value, label }) => (
    <View style={styles.stat}>
        <Text style={styles.statValue} numberOfLines={1} adjustsFontSizeToFit>
            {value}
        </Text>
        <Text style={styles.statLabel}>{label}</Text>
    </View>
);

/** Driver Home: online toggle, today's summary, assigned deliveries. */
const DriverHome = ({ onOpenDelivery }) => {
    const dispatch = useDispatch();
    const name = useSelector(state => state.auth.profile?.full_name);
    const { deliveries, isOnline, loading, loaded, error } = useSelector(state => state.driver);

    const active = useMemo(() => sortActive(deliveries), [deliveries]);
    const today = useMemo(() => todaySummary(deliveries), [deliveries]);
    const firstName = (name || '').trim().split(/\s+/)[0];

    return (
        <ScrollView
            contentContainerStyle={styles.scroll}
            showsVerticalScrollIndicator={false}
            refreshControl={
                <RefreshControl
                    refreshing={loaded && loading}
                    onRefresh={() => dispatch(getDriverDashboardStart())}
                    tintColor={Colors.ink}
                />
            }
        >
            <TabHeader eyebrow="Driver" title={firstName ? `Hi, ${firstName}` : 'Dashboard'} />

            {!!error && (
                <View style={styles.banner}>
                    <FormBanner error={error} />
                </View>
            )}

            <BatteryWarning style={styles.banner} />

            <OnlineToggle />

            <Text style={styles.sectionTitle}>Today</Text>
            <View style={styles.stats}>
                <Stat value={today.delivered} label="Delivered" />
                <Stat value={today.active} label="Active" />
                <Stat value={formatPrice(today.value)} label="Order value" />
            </View>

            <Text style={styles.sectionTitle}>Assigned deliveries</Text>
            {active.length ? (
                active.map(d => <DeliveryCard key={d.id} delivery={d} onPress={() => onOpenDelivery?.(d.id)} />)
            ) : (
                <EmptyState
                    icon={<TruckIcon size={30} color={Colors.ink} />}
                    title={!loaded ? 'Loading…' : isOnline ? 'Waiting for deliveries' : 'No deliveries'}
                    text={
                        !loaded
                            ? null
                            : isOnline
                            ? 'Paid orders are assigned to you automatically. Keep the app open.'
                            : 'Go online to start receiving deliveries.'
                    }
                />
            )}
        </ScrollView>
    );
};

export default DriverHome;
