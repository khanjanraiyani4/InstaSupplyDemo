import React, { useState } from 'react';
import { StyleSheet, Text, TextInput, TouchableOpacity, View } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

// Pill input styled like the instasupply.ca search bar: white, hairline border,
// border turns ink on focus. Password fields get a Show / Hide toggle.
const AuthInput = ({ label, error, secureTextEntry, style, onFocus, onBlur, ...inputProps }) => {
    const [focused, setFocused] = useState(false);
    const [hidden, setHidden] = useState(true);

    return (
        <View style={styles.wrapper}>
            <Text style={styles.label}>{label}</Text>
            <View
                style={[
                    styles.field,
                    focused && styles.fieldFocused,
                    !!error && styles.fieldError,
                ]}
            >
                <TextInput
                    placeholderTextColor={Colors.placeholder}
                    autoCorrect={false}
                    selectionColor={Colors.ink}
                    {...inputProps}
                    secureTextEntry={secureTextEntry && hidden}
                    onFocus={e => {
                        setFocused(true);
                        onFocus?.(e);
                    }}
                    onBlur={e => {
                        setFocused(false);
                        onBlur?.(e);
                    }}
                    style={[styles.input, style]}
                />
                {secureTextEntry && (
                    <TouchableOpacity
                        onPress={() => setHidden(h => !h)}
                        hitSlop={10}
                        accessibilityRole="button"
                        accessibilityLabel={hidden ? 'Show password' : 'Hide password'}
                    >
                        <Text style={styles.toggle}>{hidden ? 'SHOW' : 'HIDE'}</Text>
                    </TouchableOpacity>
                )}
            </View>
            {!!error && <Text style={styles.error}>{error}</Text>}
        </View>
    );
};

const styles = StyleSheet.create({
    wrapper: {
        width: '100%',
        marginBottom: 16,
    },
    label: {
        marginBottom: 8,
        marginLeft: 4,
        fontFamily: Fonts.semiBold,
        fontSize: 14,
        color: Colors.ink,
    },
    field: {
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 54,
        paddingLeft: 22,
        paddingRight: 20,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: Colors.line,
        backgroundColor: Colors.white,
    },
    fieldFocused: {
        borderColor: Colors.ink,
        shadowColor: '#000',
        shadowOpacity: 0.08,
        shadowRadius: 18,
        shadowOffset: { width: 0, height: 8 },
        elevation: 3,
    },
    fieldError: {
        borderColor: Colors.red,
    },
    input: {
        flex: 1,
        paddingVertical: 14,
        fontFamily: Fonts.medium,
        fontSize: 16,
        color: Colors.ink,
    },
    toggle: {
        marginLeft: 10,
        fontFamily: Fonts.monoBold,
        fontSize: 11,
        letterSpacing: 1.4,
        color: Colors.ink3,
    },
    error: {
        marginTop: 6,
        marginLeft: 22,
        fontFamily: Fonts.medium,
        fontSize: 13,
        color: Colors.red,
    },
});

export default AuthInput;
