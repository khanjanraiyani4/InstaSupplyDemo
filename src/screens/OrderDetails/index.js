import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, Text, TouchableOpacity, Vibration, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';

import EmptyState from '../../components/shared/EmptyState';
import DeliveryMap from '../../components/maps/DeliveryMap';
import FormBanner from '../../components/auth/FormBanner';
import PrimaryButton from '../../components/shared/PrimaryButton';
import StatusBadge from '../../components/shared/StatusBadge';
import { BackIcon, PinIcon } from '../../components/shared/Icons';
import {
    cancelOrderStart,
    clearCancelError,
    getOrdersStart,
    refreshOrderRoute,
    startOrderTracking,
    stopOrderTracking,
} from '../../actions/orderAction';
import NavigationService from '../../navigations/navigationService';
import { Colors } from '../../utils/colors';
import { formatPrice } from '../../utils/money';
import { formatDistance, formatDuration, formatEta, getArrivalState } from '../../utils/deliveryStatus';
import {
    LIVE_DELIVERY_STATUSES,
    TRACKING_STEPS,
    canCancelOrder,
    formatOrderDate,
    getRefundInfo,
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

// Exact drop-off: the delivery's pin, else the one saved on the order.
const dropoffOf = (delivery, order) => ({
    latitude: delivery?.dropoff_latitude ?? order?.delivery_latitude,
    longitude: delivery?.dropoff_longitude ?? order?.delivery_longitude,
});

const ARRIVAL_COPY = {
    arrived: {
        title: 'Your driver has arrived',
        text: () => "They're at your delivery pin now. Please meet them at the jobsite.",
    },
    approaching: {
        title: 'Your driver is approaching',
        text: (meters, seconds) =>
            [seconds ? `About ${formatDuration(seconds)} away` : null, `${formatDistance(meters)} from your pin`]
                .filter(Boolean)
                .join(' · '),
    },
    on_the_way: {
        title: 'Your order is on the way',
        text: (meters, seconds) =>
            [seconds ? `About ${formatDuration(seconds)}` : null, `${formatDistance(meters)} away`]
                .filter(Boolean)
                .join(' · '),
    },
};

// "Approaching" / "Arrived" banner; vibrates when the driver gets close.
const ArrivalBanner = ({ arrival, routeSeconds }) => {
    const previous = useRef(undefined);
    const state = arrival?.state ?? null;

    useEffect(() => {
        const before = previous.current;
        previous.current = state;
        // Not on first render (opening the screen shouldn't buzz).
        if (before !== undefined && state !== before && (state === 'approaching' || state === 'arrived')) {
            Vibration.vibrate(state === 'arrived' ? [0, 300, 150, 300] : 400);
        }
    }, [state]);

    if (!arrival) return null;
    const copy = ARRIVAL_COPY[arrival.state];
    return (
        <View
            style={[
                styles.arrival,
                arrival.state === 'arrived' && styles.arrivalArrived,
                arrival.state === 'approaching' && styles.arrivalApproaching,
            ]}
            accessibilityLiveRegion="polite"
        >
            <View style={[styles.arrivalDot, arrival.state !== 'on_the_way' && styles.arrivalDotOn]} />
            <View style={styles.flex}>
                <Text style={styles.arrivalTitle}>{copy.title}</Text>
                <Text style={styles.arrivalText}>{copy.text(arrival.meters, routeSeconds)}</Text>
            </View>
        </View>
    );
};

// Live map: the driver's vehicle driving along the route in real time
// (Supabase Realtime), pickup, drop-off and — when the Routes API is
// configured — the route ahead with an ETA.
const DriverMap = ({ location, delivery, order, route, onOffRoute }) => {
    const [now, setNow] = useState(Date.now());

    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 10000);
        return () => clearInterval(t);
    }, []);

    const age = location ? secondsAgo(location.updated_at, now) : null;
    const leg = route?.deliveryId === delivery?.id ? route?.route : null;
    const pickup = { latitude: delivery?.pickup_latitude, longitude: delivery?.pickup_longitude };
    const dropoff = dropoffOf(delivery, order);
    const headingTo = delivery?.status === 'assigned' ? 'pickup' : 'your jobsite';

    return (
        <View style={styles.mapCard}>
            <DeliveryMap
                driver={location}
                pickup={delivery?.status === 'assigned' ? pickup : null}
                dropoff={dropoff}
                polyline={leg?.polyline}
                onOffRoute={onOffRoute}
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
    const { detail, detailLoading, detailError, cancelling, cancelError } = useSelector(state => state.order);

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

    const { order, items, delivery, driverLocation, payment } = loaded;
    const cancellable = canCancelOrder(order, delivery);
    const refund = order.status === 'cancelled' ? getRefundInfo(payment) : null;

    const confirmCancel = () => {
        dispatch(clearCancelError());
        Alert.alert(
            'Cancel this order?',
            `Your driver will be told not to deliver it, and ${formatPrice(order.total_amount)} will be refunded to your card.`,
            [
                { text: 'Keep order', style: 'cancel' },
                { text: 'Cancel order', style: 'destructive', onPress: () => dispatch(cancelOrderStart(order.id)) },
            ],
        );
    };
    const isLive = LIVE_DELIVERY_STATUSES.includes(delivery?.status);
    const routeLeg =
        loaded.route?.deliveryId === delivery?.id && loaded.route?.target === 'dropoff' ? loaded.route.route : null;
    const arrival = isLive
        ? getArrivalState({
              status: delivery?.status,
              driver: driverLocation,
              dropoff: dropoffOf(delivery, order),
              routeSeconds: routeLeg?.durationSeconds,
          })
        : null;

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
                            : arrival?.state === 'arrived'
                            ? 'Driver has arrived.'
                            : arrival?.state === 'approaching'
                            ? 'Almost there.'
                            : isLive
                            ? 'On its way.'
                            : order.status === 'cancelled'
                            ? 'Order cancelled.'
                            : 'Order received.'}
                    </Text>
                    <Text style={styles.subtitle}>Placed {formatOrderDate(order.created_at)}</Text>
                </View>

                <FormBanner error={cancelError} />

                {!!refund && (
                    <View style={[styles.card, refund.state === 'failed' && styles.refundFailed]}>
                        <View style={styles.refundHeader}>
                            <Text style={styles.cardTitle}>{refund.title}</Text>
                            <Text style={styles.refundAmount}>{formatPrice(payment.amount ?? order.total_amount)}</Text>
                        </View>
                        <Text style={styles.refundText}>{refund.text}</Text>
                    </View>
                )}

                {isLive && <ArrivalBanner arrival={arrival} routeSeconds={routeLeg?.durationSeconds} />}

                {isLive && (
                    <DriverMap
                        location={driverLocation}
                        delivery={delivery}
                        order={order}
                        route={loaded.route}
                        onOffRoute={() => dispatch(refreshOrderRoute())}
                    />
                )}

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

                {cancellable && (
                    <View style={styles.cancelBlock}>
                        <PrimaryButton
                            title="Cancel order"
                            variant="ghost"
                            loading={cancelling}
                            onPress={confirmCancel}
                        />
                        <Text style={styles.cancelHint}>
                            You can cancel until your driver picks up the order. You'll get a full refund.
                        </Text>
                    </View>
                )}
            </ScrollView>
        </SafeAreaView>
    );
};

export default OrderDetails;
