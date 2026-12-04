import React, { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';

import EmptyState from '../../components/shared/EmptyState';
import DeliveryMap from '../../components/maps/DeliveryMap';
import FormBanner from '../../components/auth/FormBanner';
import StatusBadge from '../../components/shared/StatusBadge';
import { BackIcon, PinIcon } from '../../components/shared/Icons';
import {
    getOrdersStart,
    startOrderTracking,
    stopOrderTracking,
} from '../../actions/orderAction';
import NavigationService from '../../navigations/navigationService';
import { Colors } from '../../utils/colors';
import { formatPrice } from '../../utils/money';
import { formatDistance, formatDuration, formatEta } from '../../utils/deliveryStatus';
import {
    LIVE_DELIVERY_STATUSES,
    TRACKING_STEPS,
    formatOrderDate,
    getProgressIndex,
    shortOrderId,
} from '../../utils/orderStatus';
import styles from './style';

const secondsAgo = (iso, now) => Math.max(0, Math.round((now - new Date(iso).getTime()) / 1000));

const describeAge = (seconds) => {
    if (seconds < 10) return 'just now';
    if (seconds < 60) return `${seconds}s ago`;
    const m = Math.floor(seconds / 60);
    return m < 60 ? `${m} min ago` : `${Math.floor(m / 60)} h ago`;
};

// Live map: driver (Supabase Realtime), pickup, drop-off and — when the
// Routes API is configured — the driving route with an ETA.
const DriverMap = ({ location, delivery, route }) => {
    const [now, setNow] = useState(Date.now());

    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 10000);
        return () => clearInterval(t);
    }, []);

    const age = location ? secondsAgo(location.updated_at, now) : null;
    const leg = route?.deliveryId === delivery?.id ? route?.route : null;
    const pickup = { latitude: delivery?.pickup_latitude, longitude: delivery?.pickup_longitude };
    const dropoff = { latitude: delivery?.dropoff_latitude, longitude: delivery?.dropoff_longitude };
    const headingTo = delivery?.status === 'assigned' ? 'pickup' : 'your jobsite';

    return (
        <View style={styles.mapCard}>
            <DeliveryMap
                driver={location}
                pickup={delivery?.status === 'assigned' ? pickup : null}
                dropoff={dropoff}
                polyline={leg?.polyline}
            />
            {!!leg && (
                <View style={styles.etaRow}>
                    <Text style={styles.etaBig}>{formatDuration(leg.durationSeconds)}</Text>
                    <Text style={styles.etaText}>
                        {formatDistance(leg.distanceMeters)} to {headingTo} · arrives ~{formatEta(leg.durationSeconds, route.fetchedAt)}
                    </Text>
                </View>
            )}
            <View style={styles.mapFooter}>
                <View style={styles.liveDot} />
                <Text style={styles.mapFooterText}>
                    {location ? `Live · driver location updated ${describeAge(age)}` : "Waiting for the driver's location…"}
                </Text>
            </View>
            {age > 120 && (
                <Text style={styles.stale}>
                    The driver's location hasn't updated recently. It will refresh when their signal returns.
                </Text>
            )}
        </View>
    );
};

const Timeline = ({ order, delivery }) => {
    const failed = order.status === 'cancelled' || order.status === 'payment_failed';
    const progress = getProgressIndex(order, delivery);

    return (
        <View style={styles.timeline}>
            {TRACKING_STEPS.map((step, index) => {
                const done = !failed && index <= progress;
                const current = !failed && index === progress;
                const last = index === TRACKING_STEPS.length - 1;
                return (
                    <View key={step.key} style={styles.step}>
                        <View style={styles.stepRail}>
                            <View style={[styles.dot, done && styles.dotDone]}>
                                {current && <View style={styles.dotInner} />}
                            </View>
                            {!last && <View style={[styles.rail, index < progress && !failed && styles.railDone]} />}
                        </View>
                        <View style={[styles.stepBody, last && styles.stepBodyLast]}>
                            <Text style={[styles.stepTitle, !done && styles.stepTitleMuted]}>{step.title}</Text>
                            {current && <Text style={styles.stepCaption}>{step.caption}</Text>}
                        </View>
                    </View>
                );
            })}
        </View>
    );
};

const OrderDetails = ({ componentId, orderId, justPlaced = false }) => {
    const dispatch = useDispatch();
    const { detail, detailLoading, detailError } = useSelector(state => state.order);

    // Track while this screen is open; refresh the list when leaving.
    useEffect(() => {
        dispatch(startOrderTracking(orderId));
        return () => {
            dispatch(stopOrderTracking());
            dispatch(getOrdersStart());
        };
    }, [dispatch, orderId]);

    const goBack = () => NavigationService.pop(componentId);
    const loaded = detail?.order?.id === orderId ? detail : null;

    const header = (
        <View style={styles.header}>
            <TouchableOpacity
                style={styles.back}
                onPress={goBack}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Go back"
            >
                <BackIcon />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Order {shortOrderId(orderId)}</Text>
        </View>
    );

    if (!loaded) {
        return (
            <SafeAreaView style={styles.safeArea} edges={['top']}>
                {header}
                {detailLoading || !detailError ? (
                    <ActivityIndicator style={styles.loader} color={Colors.ink} />
                ) : (
                    <EmptyState
                        title="Couldn't load this order"
                        text={detailError}
                        actionTitle="Try again"
                        onAction={() => dispatch(startOrderTracking(orderId))}
                    />
                )}
            </SafeAreaView>
        );
    }

    const { order, items, delivery, driverLocation } = loaded;
    const isLive = LIVE_DELIVERY_STATUSES.includes(delivery?.status);

    return (
        <SafeAreaView style={styles.safeArea} edges={['top']}>
            {header}
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
                {justPlaced && (
                    <FormBanner message="Payment confirmed and order placed! We'll keep this page updated as it moves." />
                )}

                <View style={styles.hero}>
                    <StatusBadge status={order.status} />
                    <Text style={styles.title}>
                        {order.status === 'delivered'
                            ? 'Delivered.'
                            : isLive
                            ? 'On its way.'
                            : order.status === 'cancelled'
                            ? 'Order cancelled.'
                            : 'Order received.'}
                    </Text>
                    <Text style={styles.subtitle}>Placed {formatOrderDate(order.created_at)}</Text>
                </View>

                {isLive && <DriverMap location={driverLocation} delivery={delivery} route={loaded.route} />}

                <View style={styles.card}>
                    <Text style={styles.cardTitle}>Delivery status</Text>
                    <Timeline order={order} delivery={delivery} />
                </View>

                <View style={styles.card}>
                    <View style={styles.addressRow}>
                        <PinIcon />
                        <View style={styles.flex}>
                            <Text style={styles.cardLabel}>Deliver to</Text>
                            <Text style={styles.addressText}>{order.delivery_address}</Text>
                        </View>
                    </View>
                </View>

                <View style={styles.card}>
                    <Text style={styles.cardTitle}>Items</Text>
                    {items.map(item => (
                        <View key={item.id} style={styles.itemRow}>
                            <Text style={styles.itemQty}>{item.quantity}×</Text>
                            <Text style={styles.itemName} numberOfLines={2}>
                                {item.product_name}
                            </Text>
                            <Text style={styles.itemPrice}>{formatPrice(item.subtotal)}</Text>
                        </View>
                    ))}
                    <View style={styles.totalRow}>
                        <Text style={styles.totalLabel}>Total</Text>
                        <Text style={styles.totalValue}>{formatPrice(order.total_amount)}</Text>
                    </View>
                </View>
            </ScrollView>
        </SafeAreaView>
    );
};

export default OrderDetails;
