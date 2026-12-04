import React, { useMemo, useState } from 'react';
import { FlatList, RefreshControl, Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import DeliveryCard from '../../components/driver/DeliveryCard';
import EmptyState from '../../components/shared/EmptyState';
import TabHeader from '../../components/shared/TabHeader';
import { ClockIcon } from '../../components/shared/Icons';
import { getDriverDashboardStart } from '../../actions/driverAction';
import { Colors } from '../../utils/colors';
import { FINISHED_DELIVERY_STATUSES } from '../../utils/deliveryStatus';
import styles from './style';

const FILTERS = [
    { key: 'all', label: 'All' },
    { key: 'delivered', label: 'Delivered' },
    { key: 'cancelled', label: 'Cancelled' },
];

/** History: completed and cancelled deliveries (newest first). */
const DriverHistory = () => {
    const dispatch = useDispatch();
    const { deliveries, loading, loaded } = useSelector(state => state.driver);
    const [filter, setFilter] = useState('all');

    const finished = useMemo(
        () => deliveries.filter(d => FINISHED_DELIVERY_STATUSES.includes(d.status)),
        [deliveries],
    );
    const shown = filter === 'all' ? finished : finished.filter(d => d.status === filter);
    const deliveredCount = finished.filter(d => d.status === 'delivered').length;

    return (
        <FlatList
            data={shown}
            keyExtractor={d => d.id}
            renderItem={({ item }) => <DeliveryCard delivery={item} />}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            refreshControl={
                <RefreshControl
                    refreshing={loaded && loading}
                    onRefresh={() => dispatch(getDriverDashboardStart())}
                    tintColor={Colors.ink}
                />
            }
            ListHeaderComponent={
                <>
                    <TabHeader
                        eyebrow={`${deliveredCount} delivered`}
                        title="History"
                    />
                    <View style={styles.filters}>
                        {FILTERS.map(f => {
                            const on = f.key === filter;
                            return (
                                <TouchableOpacity
                                    key={f.key}
                                    style={[styles.filter, on && styles.filterOn]}
                                    onPress={() => setFilter(f.key)}
                                    accessibilityRole="button"
                                    accessibilityState={{ selected: on }}
                                >
                                    <Text style={[styles.filterText, on && styles.filterTextOn]}>{f.label}</Text>
                                </TouchableOpacity>
                            );
                        })}
                    </View>
                </>
            }
            ListEmptyComponent={
                <EmptyState
                    icon={<ClockIcon size={30} color={Colors.ink} />}
                    title={loaded ? 'No deliveries yet' : 'Loading…'}
                    text={loaded ? 'Completed and cancelled deliveries will appear here.' : null}
                />
            }
        />
    );
};

export default DriverHistory;
