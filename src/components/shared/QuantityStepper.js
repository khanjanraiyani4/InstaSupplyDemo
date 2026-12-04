import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { MinusIcon, PlusIcon } from './Icons';
import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

const QuantityStepper = ({ quantity, onIncrement, onDecrement, compact = false }) => (
    <View style={[styles.stepper, compact && styles.compact]}>
        <TouchableOpacity
            style={styles.btn}
            onPress={onDecrement}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Decrease quantity"
        >
            <MinusIcon size={14} color={Colors.white} />
        </TouchableOpacity>
        <Text style={styles.qty} accessibilityLabel={`Quantity ${quantity}`}>
            {quantity}
        </Text>
        <TouchableOpacity
            style={styles.btn}
            onPress={onIncrement}
            hitSlop={6}
            accessibilityRole="button"
            accessibilityLabel="Increase quantity"
        >
            <PlusIcon size={14} color={Colors.white} />
        </TouchableOpacity>
    </View>
);

const styles = StyleSheet.create({
    stepper: {
        flexDirection: 'row',
        alignItems: 'center',
        height: 38,
        paddingHorizontal: 4,
        borderRadius: 999,
        backgroundColor: Colors.ink,
    },
    compact: {
        height: 34,
    },
    btn: {
        width: 30,
        height: 30,
        alignItems: 'center',
        justifyContent: 'center',
    },
    qty: {
        minWidth: 22,
        textAlign: 'center',
        fontFamily: Fonts.extraBold,
        fontSize: 14,
        color: Colors.white,
    },
});

export default QuantityStepper;
