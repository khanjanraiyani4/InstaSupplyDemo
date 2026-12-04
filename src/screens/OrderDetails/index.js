import React, { useEffect, useRef, useState } from 'react';
import { ActivityIndicator, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import MapView, { Marker } from 'react-native-maps';
import { useDispatch, useSelector } from 'react-redux';

import EmptyState from '../../components/shared/EmptyState';
import FormBanner from '../../components/auth/FormBanner';
import StatusBadge from '../../components/shared/StatusBadge';
import PrimaryButton from '../../components/shared/PrimaryButton';
import { BackIcon, PinIcon, TruckIcon } from '../../components/shared/Icons';
import {
    clearPaymentStatus,
    getOrdersStart,
    payOrderStart,
    startOrderTracking,
    stopOrderTracking,
} from '../../actions/orderAction';
import NavigationService from '../../navigations/navigationService';
import { Colors } from '../../utils/colors';
import { formatPrice } from '../../utils/money';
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

// Live map of the driver's position. Region follows the driver as updates
// stream in over Supabase Realtime.
const DriverMap = ({ location }) => {
    const mapRef = useRef(null);
    const [now, setNow] = useState(Date.now());

    useEffect(() => {
        const t = setInterval(() => setNow(Date.now()), 10000);
        return () => clearInterval(t);
    }, []);

    useEffect(() => {
        mapRef.current?.animateCamera(
            { center: { latitude: location.latitude, longitude: location.longitude } },
            { duration: 600 },
        );
    }, [location.latitude, location.longitude]);

    const age = secondsAgo(location.updated_at, now);

    return (
        <View style={styles.mapCard}>
            <MapView
                ref={mapRef}
                style={styles.map}
                initialRegion={{
                    latitude: location.latitude,
                    longitude: location.longitude,
                    latitudeDelta: 0.02,
                    longitudeDelta: 0.02,
                }}
                showsCompass={false}
                toolbarEnabled={false}
            >
                <Marker
                    coordinate={{ latitude: location.latitude, longitude: location.longitude }}
                    title="Your driver"
                >
                    <View style={styles.driverPin}>
                        <TruckIcon size={18} color={Colors.white} />
                    </View>
                </Marker>
            </MapView>
            <View style={styles.mapFooter}>
                <View style={styles.liveDot} />
                <Text style={styles.mapFooterText}>
                    Live · driver location updated {describeAge(age)}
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

const UNPAID = ['pending', 'payment_failed'];

/** Banner text for what just happened with the payment. */
const paymentNotice = (order, checkoutPayment, payment) => {
    const latest = payment?.orderId === order.id ? payment : checkoutPayment;
    if (order.status === 'paid' && latest?.status === 'succeeded') {
        return { message: 'Payment confirmed. Your supplier is preparing the order.' };
    }
    if (!UNPAID.includes(order.status)) return null;
    if (latest?.status === 'succeeded') {
        return { message: 'Payment received! Confirming it with Stripe…' };
    }
    if (latest?.status === 'failed') {
        return { error: latest.error || 'Payment failed. Please try again.' };
    }
    if (latest?.status === 'canceled') {
        return { message: 'Order saved. Complete payment to send it to the supplier.' };
    }
    if (order.status === 'payment_failed') {
        return { error: 'Your last payment attempt failed. Please try again.' };
    }
    return null;
};

const OrderDetails = ({ componentId, orderId, justPlaced = false, checkoutPayment = null }) => {
    const dispatch = useDispatch();
    const { detail, detailLoading, detailError, paying, payment } = useSelector(state => state.order);

    // Forget "Pay now" results when leaving the screen.
    useEffect(() => () => dispatch(clearPaymentStatus()), [dispatch]);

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
    const notice = paymentNotice(order, checkoutPayment, payment);
    const awaitingConfirmation =
        UNPAID.includes(order.status) &&
        (payment?.orderId === order.id ? payment : checkoutPayment)?.status === 'succeeded';
    const canPay = UNPAID.includes(order.status) && !awaitingConfirmation;

    return (
        <SafeAreaView style={styles.safeArea} edges={['top']}>
            {header}
            <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
                {notice ? (
                    <FormBanner error={notice.error} message={notice.message} />
                ) : (
                    justPlaced && (
                        <FormBanner message="Order placed! We'll keep this page updated as it moves." />
                    )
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

                {canPay && (
                    <View style={styles.payCard}>
                        <Text style={styles.payTitle}>Payment needed</Text>
                        <Text style={styles.payText}>
                            Your order is saved. Pay now to send it to the supplier.
                        </Text>
                        <PrimaryButton
                            title={`Pay now · ${formatPrice(order.total_amount)}`}
                            onPress={() => dispatch(payOrderStart(order.id))}
                            loading={paying}
                        />
                        <Text style={styles.payNote}>
                            Secure card payment by Stripe · Test card 4242 4242 4242 4242
                        </Text>
                    </View>
                )}

                {isLive && driverLocation ? (
                    <DriverMap location={driverLocation} />
                ) : (
                    isLive && (
                        <View style={styles.mapPlaceholder}>
                            <TruckIcon size={22} />
                            <Text style={styles.mapPlaceholderText}>
                                Waiting for the driver's location…
                            </Text>
                        </View>
                    )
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
            </ScrollView>
        </SafeAreaView>
    );
};

export default OrderDetails;
