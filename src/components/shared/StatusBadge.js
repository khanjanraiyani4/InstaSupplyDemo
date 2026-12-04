import React from 'react';
import { StyleSheet, Text } from 'react-native';

import { getStatusMeta } from '../../utils/orderStatus';
import { Fonts } from '../../utils/typography';

// Pill badge (instasupply.ca `.sc-badge`).
const StatusBadge = ({ status, style }) => {
    const meta = getStatusMeta(status);
    return (
        <Text style={[styles.badge, { backgroundColor: meta.bg, color: meta.fg }, style]}>
            {meta.label}
        </Text>
    );
};

const styles = StyleSheet.create({
    badge: {
        alignSelf: 'flex-start',
        overflow: 'hidden',
        paddingVertical: 4,
        paddingHorizontal: 11,
        borderRadius: 999,
        fontFamily: Fonts.extraBold,
        fontSize: 12,
    },
});

export default StatusBadge;
