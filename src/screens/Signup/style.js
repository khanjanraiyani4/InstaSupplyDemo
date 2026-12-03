import { StyleSheet } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

export default StyleSheet.create({
    offer: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 9,
        marginTop: 4,
        marginBottom: 20,
        marginLeft: 4,
    },
    offerText: {
        fontFamily: Fonts.medium,
        fontSize: 14.5,
        color: Colors.ink2,
    },
    offerBold: {
        fontFamily: Fonts.extraBold,
        color: Colors.ink,
    },
    loginRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 22,
    },
    loginText: {
        fontFamily: Fonts.medium,
        fontSize: 14.5,
        color: Colors.ink2,
    },
    loginLink: {
        fontFamily: Fonts.bold,
        fontSize: 14.5,
        color: Colors.ink,
        textDecorationLine: 'underline',
    },
    driverCard: {
        marginTop: 32,
        padding: 22,
        borderRadius: 22,
        backgroundColor: Colors.surface,
    },
    driverEyebrow: {
        marginBottom: 10,
        fontFamily: Fonts.mono,
        fontSize: 11,
        letterSpacing: 1.8,
        textTransform: 'uppercase',
        color: Colors.ink3,
    },
    driverTitle: {
        fontFamily: Fonts.extraBold,
        fontSize: 19,
        letterSpacing: -0.5,
        color: Colors.ink,
    },
    driverText: {
        marginTop: 8,
        fontFamily: Fonts.regular,
        fontSize: 14.5,
        lineHeight: 21,
        color: Colors.ink2,
    },
});
