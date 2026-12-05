import { StyleSheet } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

export default StyleSheet.create({
    flex: {
        flex: 1,
    },
    scroll: {
        paddingBottom: 120,
    },
    body: {
        paddingHorizontal: 16,
    },
    batteryBanner: {
        marginHorizontal: 16,
    },
    chips: {
        gap: 8,
        paddingHorizontal: 16,
        paddingBottom: 14,
    },
    chip: {
        paddingVertical: 8,
        paddingHorizontal: 14,
        borderRadius: 999,
        backgroundColor: Colors.chip,
    },
    chipOn: {
        backgroundColor: Colors.ink,
    },
    chipText: {
        fontFamily: Fonts.monoBold,
        fontSize: 12.5,
        color: Colors.ink,
    },
    chipTextOn: {
        color: Colors.white,
    },
    mapCard: {
        marginBottom: 14,
        borderRadius: 22,
        overflow: 'hidden',
        borderWidth: 1,
        borderColor: Colors.line,
        backgroundColor: Colors.white,
    },
    etaRow: {
        flexDirection: 'row',
        alignItems: 'baseline',
        flexWrap: 'wrap',
        gap: 8,
        paddingHorizontal: 16,
        paddingVertical: 14,
    },
    etaBig: {
        fontFamily: Fonts.extraBold,
        fontSize: 22,
        letterSpacing: -0.6,
        color: Colors.ink,
    },
    etaText: {
        flexShrink: 1,
        fontFamily: Fonts.semiBold,
        fontSize: 13.5,
        color: Colors.ink2,
    },
    card: {
        marginBottom: 14,
        padding: 18,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: Colors.line,
        backgroundColor: Colors.white,
    },
    cardTitle: {
        fontFamily: Fonts.extraBold,
        fontSize: 18,
        letterSpacing: -0.4,
        color: Colors.ink,
    },
    stop: {
        flexDirection: 'row',
        gap: 14,
    },
    stopDone: {
        opacity: 0.5,
    },
    stopIcon: {
        width: 40,
        height: 40,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Colors.surface,
    },
    stopEyebrow: {
        fontFamily: Fonts.mono,
        fontSize: 11,
        letterSpacing: 1.6,
        textTransform: 'uppercase',
        color: Colors.ink3,
    },
    stopTitle: {
        marginTop: 4,
        fontFamily: Fonts.bold,
        fontSize: 16,
        lineHeight: 22,
        color: Colors.ink,
    },
    stopSubtitle: {
        marginTop: 2,
        fontFamily: Fonts.medium,
        fontSize: 13.5,
        lineHeight: 19,
        color: Colors.ink2,
    },
    stopActions: {
        flexDirection: 'row',
        gap: 8,
        marginTop: 12,
    },
    smallButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        paddingVertical: 9,
        paddingHorizontal: 14,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: Colors.line,
    },
    smallButtonText: {
        fontFamily: Fonts.bold,
        fontSize: 13.5,
        color: Colors.ink,
    },
    divider: {
        height: 1,
        marginVertical: 16,
        backgroundColor: Colors.line2,
    },
    itemsHead: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: 6,
    },
    item: {
        flexDirection: 'row',
        gap: 10,
        paddingVertical: 8,
    },
    itemQty: {
        minWidth: 32,
        fontFamily: Fonts.monoBold,
        fontSize: 14,
        color: Colors.ink,
    },
    itemName: {
        flex: 1,
        fontFamily: Fonts.medium,
        fontSize: 14.5,
        lineHeight: 20,
        color: Colors.ink,
    },
    totalRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginTop: 8,
        paddingTop: 12,
        borderTopWidth: 1,
        borderTopColor: Colors.line2,
    },
    totalLabel: {
        fontFamily: Fonts.semiBold,
        fontSize: 14.5,
        color: Colors.ink2,
    },
    totalValue: {
        fontFamily: Fonts.extraBold,
        fontSize: 16,
        color: Colors.ink,
    },
});
