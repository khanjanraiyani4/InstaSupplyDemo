import React from 'react';
import { StyleSheet, Text, View } from 'react-native';

import PrimaryButton from './PrimaryButton';
import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

const EmptyState = ({ icon, title, text, actionTitle, onAction }) => (
    <View style={styles.wrap}>
        {!!icon && <View style={styles.icon}>{icon}</View>}
        <Text style={styles.title}>{title}</Text>
        {!!text && <Text style={styles.text}>{text}</Text>}
        {!!actionTitle && (
            <PrimaryButton title={actionTitle} onPress={onAction} style={styles.button} />
        )}
    </View>
);

const styles = StyleSheet.create({
    wrap: {
        alignItems: 'center',
        paddingHorizontal: 32,
        paddingVertical: 48,
    },
    icon: {
        width: 72,
        height: 72,
        borderRadius: 36,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Colors.surface,
        marginBottom: 18,
    },
    title: {
        fontFamily: Fonts.extraBold,
        fontSize: 21,
        letterSpacing: -0.5,
        color: Colors.ink,
        textAlign: 'center',
    },
    text: {
        marginTop: 8,
        fontFamily: Fonts.regular,
        fontSize: 15,
        lineHeight: 22,
        color: Colors.ink2,
        textAlign: 'center',
    },
    button: {
        marginTop: 22,
        width: 'auto',
        alignSelf: 'center',
    },
});

export default EmptyState;
