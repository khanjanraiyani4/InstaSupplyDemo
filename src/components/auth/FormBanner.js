import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { AlertIcon, CheckCircleIcon } from '../shared/Icons';
import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

// Server-side error / success notice shown above an auth form.
const FormBanner = ({ error, message }) => {
    if (!error && !message) return null;
    const isError = !!error;

    return (
        <View style={[styles.banner, isError ? styles.error : styles.success]} accessibilityLiveRegion="polite">
            {isError ? <AlertIcon /> : <CheckCircleIcon />}
            <Text style={styles.text}>{error || message}</Text>
        </View>
    );
};

const styles = StyleSheet.create({
    banner: {
        width: '100%',
        flexDirection: 'row',
        alignItems: 'flex-start',
        gap: 10,
        paddingVertical: 14,
        paddingHorizontal: 18,
        borderRadius: 18,
        marginBottom: 20,
    },
    error: {
        backgroundColor: Colors.redSoft,
    },
    success: {
        backgroundColor: Colors.greenSoft,
    },
    text: {
        flex: 1,
        fontFamily: Fonts.medium,
        fontSize: 14,
        lineHeight: 20,
        color: Colors.ink,
    },
});

export default FormBanner;
