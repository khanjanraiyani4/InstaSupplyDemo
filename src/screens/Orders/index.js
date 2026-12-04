import React, { useCallback, useEffect, useMemo } from 'react';
import { ActivityIndicator, RefreshControl, SectionList, Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import EmptyState from '../../components/shared/EmptyState';
import StatusBadge from '../../components/shared/StatusBadge';
import TabHeader from '../../components/shared/TabHeader';
import { ChevronRightIcon, OrdersIcon, TruckIcon } from '../../components/shared/Icons';
import { getOrdersStart } from '../../actions/orderAction';
import NavigationService from '../../navigations/navigationService';
import { Colors } from '../../utils/colors';
import { formatPrice } from '../../utils/money';
import {
    LIVE_DELIVERY_STATUSES,
    formatOrderDate,
    isActiveOrder,
    shortOrderId,
} from '../../utils/orderStatus';
import { Screens, TabIndex } from '../../utils/strings';
import styles from './style';

const OrderCard = ({ order, onPress }) => {
    const live = LIVE_DELIVERY_STATUSES.includes(order.deliveryStatus);
    return (
        <TouchableOpacity
            style={styles.card}
            onPress={onPress}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`Order ${shortOrderId(order.id)}, ${formatPrice(order.total_amount)}`}
        >
            <View style={styles.cardTop}>
                <StatusBadge status={order.status} />
                {live && (
                    <View style={styles.live}>
                        <View style={styles.liveDot} />
                        <Text style={styles.liveText}>Live</Text>
                    </View>
                )}
            </View>
            <View style={styles.cardMain}>
                <View style={styles.flex}>
                    <Text style={styles.orderId}>Order {shortOrderId(order.id)}</Text>
                    <Text style={styles.meta}>
                        {formatOrderDate(order.created_at)} · {order.itemCount}{' '}
                        {order.itemCount === 1 ? 'item' : 'items'}
                    </Text>
                    <Text style={styles.address} numberOfLines={1}>
                        {order.delivery_address}
                    </Text>
                </View>
                <View style={styles.right}>
                    <Text style={styles.total}>{formatPrice(order.total_amount)}</Text>
                    <ChevronRightIcon />
                </View>
            </View>
            {live && (
                <View style={styles.trackRow}>
                    <TruckIcon size={16} />
                    <Text style={styles.trackText}>Track your delivery</Text>
                </View>
            )}
        </TouchableOpacity>
    );
};

const Orders = ({ componentId, onNavigateTab }) => {
    const dispatch = useDispatch();
    const { orders, ordersLoading, ordersError } = useSelector(state => state.order);

    useEffect(() => {
        dispatch(getOrdersStart());
    }, [dispatch]);

    const onRefresh = useCallback(() => dispatch(getOrdersStart()), [dispatch]);

    const sections = useMemo(() => {
        const active = orders.filter(isActiveOrder);
        const past = orders.filter(o => !isActiveOrder(o));
        return [
            active.length ? { title: 'Active', data: active } : null,
            past.length ? { title: 'Past orders', data: past } : null,
        ].filter(Boolean);
    }, [orders]);

    const openOrder = useCallback(
        order => NavigationService.pushScreen(componentId, Screens.ORDER_DETAILS, { orderId: order.id }),
        [componentId],
    );

    let empty;
    if (ordersLoading) {
        empty = <ActivityIndicator style={styles.loader} color={Colors.ink} />;
    } else if (ordersError) {
        empty = (
            <EmptyState
                title="Couldn't load your orders"
                text={ordersError}
                actionTitle="Try again"
                onAction={onRefresh}
            />
        );
    } else {
        empty = (
            <EmptyState
                icon={<OrdersIcon size={30} color={Colors.ink} />}
                title="No orders yet"
                text="Materials you order will show up here, with live delivery tracking."
                actionTitle="Start searching"
                onAction={() => onNavigateTab?.(TabIndex.HOME)}
            />
        );
    }

    return (
        <SectionList
            sections={sections}
            keyExtractor={item => item.id}
            renderItem={({ item }) => <OrderCard order={item} onPress={() => openOrder(item)} />}
            renderSectionHeader={({ section }) => (
                <Text style={styles.sectionTitle}>{section.title}</Text>
            )}
            ListHeaderComponent={<TabHeader eyebrow="Order history" title="Orders" />}
            ListEmptyComponent={empty}
            stickySectionHeadersEnabled={false}
            contentContainerStyle={styles.list}
            showsVerticalScrollIndicator={false}
            refreshControl={
                <RefreshControl
                    refreshing={ordersLoading && orders.length > 0}
                    onRefresh={onRefresh}
                    tintColor={Colors.ink}
                />
            }
        />
    );
};

export default Orders;
