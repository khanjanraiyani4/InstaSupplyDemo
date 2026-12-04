import React, { useEffect, useMemo, useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import AuthInput from '../../components/auth/AuthInput';
import FormBanner from '../../components/auth/FormBanner';
import { tintFor } from '../../components/home/ProductCard';
import EmptyState from '../../components/shared/EmptyState';
import PrimaryButton from '../../components/shared/PrimaryButton';
import QuantityStepper from '../../components/shared/QuantityStepper';
import LocationPicker from '../../components/maps/LocationPicker';
import TabHeader from '../../components/shared/TabHeader';
import { CartIcon, PinIcon, TrashIcon } from '../../components/shared/Icons';
import {
    decrementCartItem,
    incrementCartItem,
    removeFromCart,
    setDeliveryAddress,
    setDeliveryLocation,
} from '../../actions/cartAction';
import { captureCustomerLocation } from '../../actions/customerAction';
import { clearPlaceError, placeOrderStart } from '../../actions/orderAction';
import { Colors } from '../../utils/colors';
import { formatPrice } from '../../utils/money';
import { TabIndex } from '../../utils/strings';
import styles from './style';

const Cart = ({ onNavigateTab }) => {
    const dispatch = useDispatch();
    const { items, deliveryAddress, deliveryLocation } = useSelector(state => state.cart);
    const { placing, placeError } = useSelector(state => state.order);
    const locationStatus = useSelector(state => state.customerLocation.status);
    const [addressError, setAddressError] = useState(null);
    const [pinError, setPinError] = useState(null);

    // No pin yet (e.g. location was skipped at login): try once more here.
    useEffect(() => {
        if (items.length && !deliveryLocation && locationStatus === 'idle') {
            dispatch(captureCustomerLocation());
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    const count = useMemo(() => items.reduce((n, i) => n + i.quantity, 0), [items]);
    const subtotal = useMemo(() => items.reduce((s, i) => s + i.price * i.quantity, 0), [items]);

    // Clear a stale checkout error when leaving the tab. (A successful order
    // is handled by MainTabs, which stays mounted.)
    useEffect(() => () => dispatch(clearPlaceError()), [dispatch]);

    const onPlaceOrder = () => {
        const missingAddress = !deliveryAddress.trim();
        const missingPin = !deliveryLocation;
        setAddressError(missingAddress ? 'Enter the jobsite address for delivery.' : null);
        setPinError(missingPin ? 'Drop a pin on the map so the driver finds the exact spot.' : null);
        if (missingAddress || missingPin) return;
        dispatch(placeOrderStart());
    };

    if (!items.length) {
        return (
            <View style={styles.flex}>
                <TabHeader eyebrow="Cart" title="Your cart" />
                <EmptyState
                    icon={<CartIcon size={30} color={Colors.ink} />}
                    title="Your cart is empty"
                    text="Search local suppliers and add materials for your jobsite."
                    actionTitle="Start searching"
                    onAction={() => onNavigateTab?.(TabIndex.HOME)}
                />
            </View>
        );
    }

    return (
        <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
            <ScrollView
                contentContainerStyle={styles.scroll}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                <TabHeader eyebrow={`${count} ${count === 1 ? 'item' : 'items'}`} title="Your cart" />

                <View style={styles.section}>
                    {items.map((item, index) => (
                        <View
                            key={item.productId}
                            style={[styles.item, index === items.length - 1 && styles.itemLast]}
                        >
                            <View style={[styles.thumb, { backgroundColor: tintFor(item.category || '') }]}>
                                <Text style={styles.thumbText}>
                                    {(item.category || 'IS').slice(0, 2).toUpperCase()}
                                </Text>
                            </View>
                            <View style={styles.itemBody}>
                                <Text style={styles.itemName} numberOfLines={2}>
                                    {item.name}
                                </Text>
                                <Text style={styles.itemMeta}>
                                    {formatPrice(item.price)}
                                    {item.unit ? ` / ${item.unit}` : ''}
                                </Text>
                                <View style={styles.itemActions}>
                                    <QuantityStepper
                                        compact
                                        quantity={item.quantity}
                                        onIncrement={() => dispatch(incrementCartItem(item.productId))}
                                        onDecrement={() => dispatch(decrementCartItem(item.productId))}
                                    />
                                    <TouchableOpacity
                                        onPress={() => dispatch(removeFromCart(item.productId))}
                                        hitSlop={10}
                                        accessibilityRole="button"
                                        accessibilityLabel={`Remove ${item.name}`}
                                    >
                                        <TrashIcon />
                                    </TouchableOpacity>
                                </View>
                            </View>
                            <Text style={styles.itemTotal}>{formatPrice(item.price * item.quantity)}</Text>
                        </View>
                    ))}
                </View>

                <View style={styles.section}>
                    <View style={styles.sectionHead}>
                        <PinIcon />
                        <Text style={styles.sectionTitle}>Deliver to</Text>
                    </View>
                    <AuthInput
                        label="Jobsite address"
                        value={deliveryAddress}
                        onChangeText={text => dispatch(setDeliveryAddress(text))}
                        error={addressError}
                        placeholder="123 King St W, Toronto, ON"
                        autoCapitalize="words"
                        autoComplete="street-address"
                        textContentType="fullStreetAddress"
                        maxLength={500}
                        editable={!placing}
                    />
                    <LocationPicker
                        location={deliveryLocation}
                        status={locationStatus}
                        error={pinError}
                        disabled={placing}
                        onChange={location => {
                            setPinError(null);
                            dispatch(setDeliveryLocation(location));
                        }}
                        onUseCurrent={() => {
                            setPinError(null);
                            dispatch(captureCustomerLocation({ force: true }));
                        }}
                    />
                </View>

                <View style={[styles.section, styles.summary]}>
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Subtotal</Text>
                        <Text style={styles.summaryValue}>{formatPrice(subtotal)}</Text>
                    </View>
                    <View style={styles.summaryRow}>
                        <Text style={styles.summaryLabel}>Delivery</Text>
                        <Text style={[styles.summaryValue, styles.free]}>$0.00</Text>
                    </View>
                    <View style={[styles.summaryRow, styles.totalRow]}>
                        <Text style={styles.totalLabel}>Total</Text>
                        <Text style={styles.totalValue}>{formatPrice(subtotal)}</Text>
                    </View>
                    <Text style={styles.note}>
                        Prices are confirmed by InstaSupply when you place the order.
                    </Text>
                </View>

                <View style={styles.checkout}>
                    <FormBanner error={placeError} />
                    <PrimaryButton
                        title={`Pay ${formatPrice(subtotal)}`}
                        onPress={onPlaceOrder}
                        loading={placing}
                    />
                    <Text style={styles.secure}>
                        Your order is placed only after the payment succeeds. Secure card
                        payment by Stripe · Test mode: use card 4242 4242 4242 4242
                    </Text>
                </View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
};

export default Cart;
