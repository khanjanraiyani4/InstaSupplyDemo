import { StyleSheet } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

export default StyleSheet.create({
    flex: {
        flex: 1,
    },
    list: {
        paddingBottom: 32,
    },
    loader: {
        marginTop: 40,
    },
    sectionTitle: {
        paddingHorizontal: 20,
        paddingTop: 6,
        paddingBottom: 10,
        fontFamily: Fonts.mono,
        fontSize: 11.5,
        letterSpacing: 1.8,
        textTransform: 'uppercase',
        color: Colors.ink3,
    },
    card: {
        marginHorizontal: 16,
        marginBottom: 12,
        padding: 16,
        borderRadius: 18,
        borderWidth: 1,
        borderColor: Colors.line,
        backgroundColor: Colors.white,
    },
    cardTop: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 12,
    },
    live: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
    },
    liveDot: {
        width: 7,
        height: 7,
        borderRadius: 4,
        backgroundColor: '#1E9E5A',
    },
    liveText: {
        fontFamily: Fonts.bold,
        fontSize: 12.5,
        color: '#1E9E5A',
    },
    cardMain: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
    },
    orderId: {
        fontFamily: Fonts.extraBold,
        fontSize: 17,
        letterSpacing: -0.4,
        color: Colors.ink,
    },
    meta: {
        marginTop: 3,
        fontFamily: Fonts.medium,
        fontSize: 13,
        color: Colors.ink3,
    },
    address: {
        marginTop: 2,
        fontFamily: Fonts.regular,
        fontSize: 13,
        color: Colors.ink2,
    },
    right: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 4,
    },
    total: {
        fontFamily: Fonts.extraBold,
        fontSize: 16,
        color: Colors.ink,
    },
    trackRow: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 14,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: Colors.line2,
    },
    trackText: {
        fontFamily: Fonts.bold,
        fontSize: 14,
        color: Colors.ink,
    },
});
