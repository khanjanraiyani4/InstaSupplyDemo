import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import BrandLogo from '../shared/BrandLogo';
import { BackIcon } from '../shared/Icons';
import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

/**
 * Shared frame for the auth screens, following the instasupply.ca hero:
 * brand header, mono eyebrow, extra-bold tight headline, grey sub-line.
 */
const AuthLayout = ({ eyebrow, title, subtitle, onBack, children }) => (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
        <KeyboardAvoidingView
            style={styles.flex}
            behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
            <ScrollView
                contentContainerStyle={styles.scroll}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                <View style={styles.header}>
                    {onBack ? (
                        <TouchableOpacity
                            style={styles.back}
                            onPress={onBack}
                            hitSlop={8}
                            accessibilityRole="button"
                            accessibilityLabel="Go back"
                        >
                            <BackIcon />
                        </TouchableOpacity>
                    ) : null}
                    <BrandLogo />
                </View>

                <View style={styles.hero}>
                    {!!eyebrow && <Text style={styles.eyebrow}>{eyebrow}</Text>}
                    <Text style={styles.title}>{title}</Text>
                    {!!subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
                </View>

                {children}
            </ScrollView>
        </KeyboardAvoidingView>
    </SafeAreaView>
);

const styles = StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: Colors.white,
    },
    flex: {
        flex: 1,
    },
    scroll: {
        flexGrow: 1,
        paddingHorizontal: 24,
        paddingBottom: 32,
    },
    header: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
        paddingTop: 12,
        paddingBottom: 8,
    },
    back: {
        width: 40,
        height: 40,
        borderRadius: 20,
        borderWidth: 1,
        borderColor: Colors.line,
        alignItems: 'center',
        justifyContent: 'center',
    },
    hero: {
        paddingTop: 36,
        paddingBottom: 28,
    },
    eyebrow: {
        marginBottom: 14,
        fontFamily: Fonts.mono,
        fontSize: 12,
        letterSpacing: 1.9,
        textTransform: 'uppercase',
        color: Colors.ink3,
    },
    title: {
        fontFamily: Fonts.extraBold,
        fontSize: 40,
        lineHeight: 42,
        letterSpacing: -1.8,
        color: Colors.ink,
    },
    subtitle: {
        marginTop: 14,
        fontFamily: Fonts.regular,
        fontSize: 17,
        lineHeight: 25,
        color: Colors.ink2,
    },
});

export default AuthLayout;
