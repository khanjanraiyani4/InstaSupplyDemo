import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { ChevronRightIcon, PinIcon } from '../shared/Icons';
import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';
import { formatPrice } from '../../utils/money';
import { formatOrderDate, shortOrderId } from '../../utils/orderStatus';
import { getDeliveryStatusMeta } from '../../utils/deliveryStatus';

export const DeliveryBadge = ({ status, style }) => {
    const meta = getDeliveryStatusMeta(status);
    return <Text style={[styles.badge, { backgroundColor: meta.bg, color: meta.fg }, style]}>{meta.label}</Text>;
};

/** One delivery in the Home (assigned) and History lists. */
const DeliveryCard = ({ delivery, onPress }) => {
    const itemCount = (delivery.items ?? []).reduce((n, i) => n + (i.quantity || 0), 0);
    const when =
        delivery.status === 'delivered'
            ? `Delivered ${formatOrderDate(delivery.delivered_at)}`
            : delivery.status === 'cancelled'
            ? `Cancelled ${formatOrderDate(delivery.cancelled_at || delivery.created_at)}`
            : `Assigned ${formatOrderDate(delivery.assigned_at || delivery.created_at)}`;

    const body = (
        <>
            <View style={styles.top}>
                <DeliveryBadge status={delivery.status} />
                <Text style={styles.orderId}>{shortOrderId(delivery.order_id)}</Text>
            </View>
            <View style={styles.addressRow}>
                <PinIcon size={16} color={Colors.ink2} />
                <Text style={styles.address} numberOfLines={2}>
                    {delivery.dropoff?.address || 'Address unavailable'}
                </Text>
                {!!onPress && <ChevronRightIcon />}
            </View>
            <Text style={styles.meta}>
                {itemCount} {itemCount === 1 ? 'item' : 'items'} · {formatPrice(delivery.order?.total_amount)} · {when}
            </Text>
        </>
    );

    if (!onPress) return <View style={styles.card}>{body}</View>;
    return (
        <TouchableOpacity
            style={styles.card}
            onPress={onPress}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityLabel={`Open delivery ${shortOrderId(delivery.order_id)}`}
        >
            {body}
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    card: {
        marginHorizontal: 16,
        marginBottom: 10,
        padding: 16,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: Colors.line,
        backgroundColor: Colors.white,
    },
    top: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
    },
    badge: {
        alignSelf: 'flex-start',
        overflow: 'hidden',
        paddingVertical: 4,
        paddingHorizontal: 11,
        borderRadius: 999,
        fontFamily: Fonts.extraBold,
        fontSize: 12,
    },
    orderId: {
        fontFamily: Fonts.mono,
        fontSize: 12,
        color: Colors.ink3,
    },
    addressRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 12,
    },
    address: {
        flex: 1,
        fontFamily: Fonts.bold,
        fontSize: 15.5,
        lineHeight: 21,
        color: Colors.ink,
    },
    meta: {
        marginTop: 8,
        fontFamily: Fonts.medium,
        fontSize: 13,
        color: Colors.ink2,
    },
});

export default DeliveryCard;
