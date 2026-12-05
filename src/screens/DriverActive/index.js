import React, { useMemo } from 'react';
import { Alert, Linking, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import FormBanner from '../../components/auth/FormBanner';
import { DeliveryBadge } from '../../components/driver/DeliveryCard';
import DeliveryMap from '../../components/maps/DeliveryMap';
import EmptyState from '../../components/shared/EmptyState';
import PrimaryButton from '../../components/shared/PrimaryButton';
import TabHeader from '../../components/shared/TabHeader';
import { BoxIcon, NavigateIcon, PhoneIcon, PinIcon, RouteIcon } from '../../components/shared/Icons';
import { selectDelivery, updateDeliveryStatusStart } from '../../actions/driverAction';
import BatteryWarning from '../../components/driver/BatteryWarning';
import { confirmBatteryBeforeDelivery } from '../../utils/battery';
import { Colors } from '../../utils/colors';
import { formatPrice } from '../../utils/money';
import { shortOrderId } from '../../utils/orderStatus';
import {
    formatDistance,
    formatDuration,
    formatEta,
    ARRIVED_METERS,
    distanceMeters,
    getCurrentDelivery,
    hasCoords,
    sortActive,
} from '../../utils/deliveryStatus';
import { DriverTabIndex } from '../../utils/strings';
import styles from './style';

/** Opens turn-by-turn directions in Google Maps (app or browser). */
const navigateTo = (place) => {
    const destination = hasCoords(place) ? `${place.latitude},${place.longitude}` : place?.address;
    if (!destination) return;
    Linking.openURL(
        `https://www.google.com/maps/dir/?api=1&travelmode=driving&destination=${encodeURIComponent(destination)}`,
    ).catch(() => Alert.alert('Could not open maps', 'Install Google Maps or try again.'));
};

const callCustomer = (phone) =>
    Linking.openURL(`tel:${phone.replace(/[^\d+]/g, '')}`).catch(() =>
        Alert.alert('Could not start a call', phone),
    );

const Stop = ({ icon, eyebrow, title, subtitle, done, actions }) => (
    <View style={[styles.stop, done && styles.stopDone]}>
        <View style={styles.stopIcon}>{icon}</View>
        <View style={styles.flex}>
            <Text style={styles.stopEyebrow}>{done ? `${eyebrow} · done` : eyebrow}</Text>
            <Text style={styles.stopTitle}>{title}</Text>
            {!!subtitle && <Text style={styles.stopSubtitle}>{subtitle}</Text>}
            {!!actions && <View style={styles.stopActions}>{actions}</View>}
        </View>
    </View>
);

const SmallButton = ({ icon, title, onPress }) => (
    <TouchableOpacity style={styles.smallButton} onPress={onPress} activeOpacity={0.8} accessibilityRole="button">
        {icon}
        <Text style={styles.smallButtonText}>{title}</Text>
    </TouchableOpacity>
);

/** Active Delivery: live map, route + ETA, pickup / drop-off, actions. */
const DriverActive = ({ onNavigateTab }) => {
    const dispatch = useDispatch();
    const driver = useSelector(state => state.driver);
    const { position, route, updatingDeliveryId, error, locationStatus } = driver;

    const active = useMemo(() => sortActive(driver.deliveries), [driver.deliveries]);
    const delivery = getCurrentDelivery(driver);

    if (!delivery) {
        return (
            <View style={styles.flex}>
                <TabHeader eyebrow="Active delivery" title="Nothing to deliver" />
                <EmptyState
                    icon={<RouteIcon size={30} color={Colors.ink} />}
                    title="No active delivery"
                    text={
                        driver.isOnline
                            ? "You're online. New deliveries show up here as soon as they're assigned."
                            : 'Go online on the Home tab to receive deliveries.'
                    }
                    actionTitle="Go to Home"
                    onAction={() => onNavigateTab?.(DriverTabIndex.HOME)}
                />
            </View>
        );
    }

    const pickedUp = delivery.status !== 'assigned';
    // Straight-line distance to where the driver is heading (the customer's pin
    // after pickup); used when no route is available.
    const targetLabel = pickedUp ? 'drop-off' : 'pickup';
    const toTarget = distanceMeters(position, pickedUp ? delivery.dropoff : delivery.pickup);
    const updating = updatingDeliveryId === delivery.id;
    const routeForThis = route?.deliveryId === delivery.id ? route : null;
    const leg = routeForThis?.route;
    const itemCount = (delivery.items ?? []).reduce((n, i) => n + (i.quantity || 0), 0);

    // Picking up starts the delivery run: battery check first (under 20 %).
    const confirmPickedUp = async () => {
        if (!(await confirmBatteryBeforeDelivery('Start anyway'))) return;
        askPickedUp();
    };

    const askPickedUp = () =>
        Alert.alert('Picked up?', 'Confirm you have collected every item for this order.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Picked up', onPress: () => dispatch(updateDeliveryStatusStart(delivery.id, 'picked_up')) },
        ]);

    const confirmDelivered = () =>
        Alert.alert('Mark as delivered?', 'Confirm the materials were dropped off at the jobsite.', [
            { text: 'Cancel', style: 'cancel' },
            { text: 'Delivered', onPress: () => dispatch(updateDeliveryStatusStart(delivery.id, 'delivered')) },
        ]);

    return (
        <ScrollView contentContainerStyle={styles.scroll} showsVerticalScrollIndicator={false}>
            <TabHeader
                eyebrow={`Active delivery · ${shortOrderId(delivery.order_id)}`}
                title={pickedUp ? 'Head to drop-off' : 'Head to pickup'}
            />

            <BatteryWarning style={styles.batteryBanner} />

            {active.length > 1 && (
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                    {active.map(d => {
                        const on = d.id === delivery.id;
                        return (
                            <TouchableOpacity
                                key={d.id}
                                style={[styles.chip, on && styles.chipOn]}
                                onPress={() => dispatch(selectDelivery(d.id))}
                                accessibilityRole="button"
                                accessibilityState={{ selected: on }}
                            >
                                <Text style={[styles.chipText, on && styles.chipTextOn]}>{shortOrderId(d.order_id)}</Text>
                            </TouchableOpacity>
                        );
                    })}
                </ScrollView>
            )}

            <View style={styles.body}>
                {!!error && <FormBanner error={error} />}

                <View style={styles.mapCard}>
                    <DeliveryMap
                        driver={position}
                        pickup={delivery.pickup}
                        dropoff={delivery.dropoff}
                        polyline={leg?.polyline}
                        showsUserLocation={false}
                    />
                    <View style={styles.etaRow}>
                        {leg ? (
                            <>
                                <Text style={styles.etaBig}>{formatDuration(leg.durationSeconds)}</Text>
                                <Text style={styles.etaText}>
                                    {formatDistance(leg.distanceMeters)} to {routeForThis.target === 'pickup' ? 'pickup' : 'drop-off'}
                                    {' · '}arrive {formatEta(leg.durationSeconds, routeForThis.fetchedAt)}
                                </Text>
                            </>
                        ) : (
                            <Text style={styles.etaText}>
                                {locationStatus === 'denied'
                                    ? 'Location access is off — customers cannot track you.'
                                    : !position
                                    ? 'Finding your location…'
                                    : toTarget <= ARRIVED_METERS
                                    ? `You're at the ${targetLabel}`
                                    : Number.isFinite(toTarget)
                                    ? `${formatDistance(toTarget)} to ${targetLabel} (straight line) · live location shared`
                                    : routeForThis?.configured === false
                                    ? 'Live location shared · route and ETA are not set up'
                                    : 'Live location shared with the customer'}
                            </Text>
                        )}
                    </View>
                </View>

                <View style={styles.card}>
                    <Stop
                        icon={<BoxIcon size={18} />}
                        eyebrow="Pickup"
                        title={delivery.pickup?.name || 'Pickup'}
                        subtitle={delivery.pickup?.address}
                        done={pickedUp}
                        actions={
                            !pickedUp && (
                                <SmallButton
                                    icon={<NavigateIcon size={15} />}
                                    title="Navigate"
                                    onPress={() => navigateTo(delivery.pickup)}
                                />
                            )
                        }
                    />
                    <View style={styles.divider} />
                    <Stop
                        icon={<PinIcon size={18} />}
                        eyebrow="Drop-off"
                        title={delivery.dropoff?.address || 'Address unavailable'}
                        subtitle={delivery.customer?.name ? `Customer: ${delivery.customer.name}` : null}
                        actions={
                            <>
                                <SmallButton
                                    icon={<NavigateIcon size={15} />}
                                    title="Navigate"
                                    onPress={() => navigateTo(delivery.dropoff)}
                                />
                                {!!delivery.customer?.phone && (
                                    <SmallButton
                                        icon={<PhoneIcon size={15} />}
                                        title="Call"
                                        onPress={() => callCustomer(delivery.customer.phone)}
                                    />
                                )}
                            </>
                        }
                    />
                </View>

                <View style={styles.card}>
                    <View style={styles.itemsHead}>
                        <Text style={styles.cardTitle}>
                            {itemCount} {itemCount === 1 ? 'item' : 'items'}
                        </Text>
                        <DeliveryBadge status={delivery.status} />
                    </View>
                    {(delivery.items ?? []).map((item, index) => (
                        <View key={`${item.name}-${index}`} style={styles.item}>
                            <Text style={styles.itemQty}>{item.quantity}×</Text>
                            <Text style={styles.itemName}>{item.name}</Text>
                        </View>
                    ))}
                    <View style={styles.totalRow}>
                        <Text style={styles.totalLabel}>Order total</Text>
                        <Text style={styles.totalValue}>{formatPrice(delivery.order?.total_amount)}</Text>
                    </View>
                </View>

                {pickedUp ? (
                    <PrimaryButton title="Mark as delivered" onPress={confirmDelivered} loading={updating} />
                ) : (
                    <PrimaryButton title="Picked up" onPress={confirmPickedUp} loading={updating} />
                )}
            </View>
        </ScrollView>
    );
};

export default DriverActive;
