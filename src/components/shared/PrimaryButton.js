import React from 'react';
import { ActivityIndicator, StyleSheet, Text, TouchableOpacity } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

// Pill buttons from instasupply.ca: `dark` (.btn-dark) and `ghost` (.btn-ghost).
const PrimaryButton = ({
    title,
    onPress,
    loading = false,
    disabled = false,
    variant = 'dark',
    style,
}) => {
    const isDisabled = disabled || loading;
    const ghost = variant === 'ghost';

    return (
        <TouchableOpacity
            style={[styles.button, ghost ? styles.ghost : styles.dark, isDisabled && styles.disabled, style]}
            onPress={onPress}
            disabled={isDisabled}
            activeOpacity={0.85}
            accessibilityRole="button"
            accessibilityState={{ disabled: isDisabled, busy: loading }}
        >
            {loading ? (
                <ActivityIndicator color={ghost ? Colors.ink : Colors.white} />
            ) : (
                <Text style={[styles.text, ghost && styles.ghostText]}>{title}</Text>
            )}
        </TouchableOpacity>
    );
};

const styles = StyleSheet.create({
    button: {
        width: '100%',
        minHeight: 56,
        paddingHorizontal: 32,
        borderRadius: 999,
        borderWidth: 1.5,
        alignItems: 'center',
        justifyContent: 'center',
    },
    dark: {
        backgroundColor: Colors.ink,
        borderColor: Colors.ink,
        shadowColor: '#000',
        shadowOpacity: 0.18,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 10 },
        elevation: 4,
    },
    ghost: {
        backgroundColor: Colors.white,
        borderColor: Colors.line,
    },
    disabled: {
        opacity: 0.55,
    },
    text: {
        fontFamily: Fonts.bold,
        fontSize: 16,
        color: Colors.white,
    },
    ghostText: {
        color: Colors.ink,
    },
});

export default PrimaryButton;
