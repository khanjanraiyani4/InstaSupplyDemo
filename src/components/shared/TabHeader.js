import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

// Page heading used by each tab: mono eyebrow + extra-bold title (site hero style).
const TabHeader = ({ eyebrow, title, right, style }) => (
    <View style={[styles.row, style]}>
        <View style={styles.flex}>
            {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
            <Text style={styles.title}>{title}</Text>
        </View>
        {right}
    </View>
);

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'flex-end',
        paddingHorizontal: 20,
        paddingTop: 12,
        paddingBottom: 16,
    },
    flex: {
        flex: 1,
    },
    eyebrow: {
        marginBottom: 8,
        fontFamily: Fonts.mono,
        fontSize: 11.5,
        letterSpacing: 1.8,
        textTransform: 'uppercase',
        color: Colors.ink3,
    },
    title: {
        fontFamily: Fonts.extraBold,
        fontSize: 32,
        lineHeight: 36,
        letterSpacing: -1.2,
        color: Colors.ink,
    },
});

export default TabHeader;
