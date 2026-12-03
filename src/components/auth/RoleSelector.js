import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

export const ROLES = {
    CUSTOMER: 'customer',
    DRIVER: 'driver',
};

const OPTIONS = [
    {
        value: ROLES.CUSTOMER,
        title: 'Customer',
        caption: 'Order building supplies',
    },
    {
        value: ROLES.DRIVER,
        title: 'Driver',
        caption: 'Deliver materials',
    },
];

// Two side-by-side cards (instasupply.ca card style: 22px radius, hairline
// border, ink border when selected).
const RoleSelector = ({ value, onChange, disabled = false }) => (
    <View style={styles.wrapper}>
        <Text style={styles.label}>I want to join as</Text>
        <View style={styles.row} accessibilityRole="radiogroup">
            {OPTIONS.map(option => {
                const selected = value === option.value;
                return (
                    <TouchableOpacity
                        key={option.value}
                        style={[styles.card, selected && styles.cardSelected]}
                        onPress={() => onChange(option.value)}
                        disabled={disabled}
                        activeOpacity={0.85}
                        accessibilityRole="radio"
                        accessibilityState={{ selected, disabled }}
                        accessibilityLabel={`${option.title}: ${option.caption}`}
                    >
                        <View style={[styles.radio, selected && styles.radioSelected]}>
                            {selected && <View style={styles.radioDot} />}
                        </View>
                        <Text style={styles.title}>{option.title}</Text>
                        <Text style={styles.caption}>{option.caption}</Text>
                    </TouchableOpacity>
                );
            })}
        </View>
    </View>
);

const styles = StyleSheet.create({
    wrapper: {
        width: '100%',
        marginBottom: 20,
    },
    label: {
        marginBottom: 8,
        marginLeft: 4,
        fontFamily: Fonts.semiBold,
        fontSize: 14,
        color: Colors.ink,
    },
    row: {
        flexDirection: 'row',
        gap: 12,
    },
    card: {
        flex: 1,
        padding: 16,
        borderRadius: 22,
        borderWidth: 1.5,
        borderColor: Colors.line,
        backgroundColor: Colors.white,
    },
    cardSelected: {
        borderColor: Colors.ink,
        backgroundColor: Colors.surface,
    },
    radio: {
        width: 20,
        height: 20,
        borderRadius: 10,
        borderWidth: 1.5,
        borderColor: Colors.line,
        alignItems: 'center',
        justifyContent: 'center',
        marginBottom: 14,
    },
    radioSelected: {
        borderColor: Colors.ink,
    },
    radioDot: {
        width: 10,
        height: 10,
        borderRadius: 5,
        backgroundColor: Colors.ink,
    },
    title: {
        fontFamily: Fonts.extraBold,
        fontSize: 17,
        letterSpacing: -0.4,
        color: Colors.ink,
    },
    caption: {
        marginTop: 3,
        fontFamily: Fonts.medium,
        fontSize: 13,
        color: Colors.ink2,
    },
});

export default RoleSelector;
