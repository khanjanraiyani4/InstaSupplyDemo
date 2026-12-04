import React, { memo } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import QuantityStepper from '../shared/QuantityStepper';
import { BoltIcon, PlusIcon } from '../shared/Icons';
import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';
import { formatPrice } from '../../utils/money';

// Pastel photo backgrounds used by the supplier cards on instasupply.ca.
const TINTS = ['#FBEEC6', '#DCEAFE', '#F9E1EE', '#ECE8F5', '#D8EEF5', '#F0E3D0', '#E7F5EC'];

export const tintFor = (key = '') => {
    let h = 0;
    // eslint-disable-next-line no-bitwise -- unsigned 32-bit string hash
    for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
    return TINTS[h % TINTS.length];
};

// Supplier-card style: tinted tile, grey category, bold name, green ETA line.
const ProductCard = ({ product, quantity, onAdd, onIncrement, onDecrement }) => {
    const category = product.category || 'Building supplies';

    return (
        <View style={styles.card}>
            <View style={[styles.photo, { backgroundColor: tintFor(category) }]}>
                <Text style={styles.monogram}>{category.slice(0, 2).toUpperCase()}</Text>
                {!!product.unit && <Text style={styles.unitBadge}>per {product.unit}</Text>}
            </View>

            <Text style={styles.category} numberOfLines={1}>
                {category}
            </Text>
            <Text style={styles.name} numberOfLines={2}>
                {product.name}
            </Text>
            <View style={styles.meta}>
                <BoltIcon />
                <Text style={styles.eta}>Same-day delivery</Text>
            </View>

            <View style={styles.footer}>
                <Text style={styles.price}>{formatPrice(product.price)}</Text>
                {quantity > 0 ? (
                    <QuantityStepper
                        compact
                        quantity={quantity}
                        onIncrement={onIncrement}
                        onDecrement={onDecrement}
                    />
                ) : (
                    <TouchableOpacity
                        style={styles.add}
                        onPress={onAdd}
                        activeOpacity={0.85}
                        accessibilityRole="button"
                        accessibilityLabel={`Add ${product.name} to cart`}
                    >
                        <PlusIcon size={16} color={Colors.white} />
                    </TouchableOpacity>
                )}
            </View>
        </View>
    );
};

const styles = StyleSheet.create({
    card: {
        flex: 1,
        padding: 10,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: Colors.line,
        backgroundColor: Colors.white,
    },
    photo: {
        height: 116,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 12,
    },
    monogram: {
        fontFamily: Fonts.extraBold,
        fontSize: 34,
        letterSpacing: -1.5,
        color: 'rgba(10,10,10,0.18)',
    },
    unitBadge: {
        position: 'absolute',
        top: 10,
        left: 10,
        overflow: 'hidden',
        paddingVertical: 3,
        paddingHorizontal: 9,
        borderRadius: 999,
        backgroundColor: Colors.white,
        fontFamily: Fonts.bold,
        fontSize: 11,
        color: Colors.ink,
    },
    category: {
        paddingHorizontal: 2,
        fontFamily: Fonts.semiBold,
        fontSize: 12,
        color: Colors.ink3,
    },
    name: {
        minHeight: 40,
        marginTop: 2,
        paddingHorizontal: 2,
        fontFamily: Fonts.extraBold,
        fontSize: 15,
        lineHeight: 20,
        letterSpacing: -0.3,
        color: Colors.ink,
    },
    meta: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
        marginTop: 6,
        paddingHorizontal: 2,
    },
    eta: {
        fontFamily: Fonts.bold,
        fontSize: 12,
        color: '#1E9E5A',
    },
    footer: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginTop: 12,
        paddingLeft: 2,
    },
    price: {
        fontFamily: Fonts.extraBold,
        fontSize: 17,
        letterSpacing: -0.4,
        color: Colors.ink,
    },
    add: {
        width: 36,
        height: 36,
        borderRadius: 18,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Colors.ink,
    },
});

export default memo(ProductCard);
