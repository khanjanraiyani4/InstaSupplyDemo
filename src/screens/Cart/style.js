import { StyleSheet } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

export default StyleSheet.create({
    flex: {
        flex: 1,
    },
    scroll: {
        paddingBottom: 32,
    },
    section: {
        marginHorizontal: 16,
        marginBottom: 14,
        padding: 16,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: Colors.line,
        backgroundColor: Colors.white,
    },
    item: {
        flexDirection: 'row',
        gap: 12,
        paddingBottom: 16,
        marginBottom: 16,
        borderBottomWidth: 1,
        borderBottomColor: Colors.line2,
    },
    itemLast: {
        paddingBottom: 0,
        marginBottom: 0,
        borderBottomWidth: 0,
    },
    thumb: {
        width: 64,
        height: 64,
        borderRadius: 14,
        alignItems: 'center',
        justifyContent: 'center',
    },
    thumbText: {
        fontFamily: Fonts.extraBold,
        fontSize: 20,
        letterSpacing: -1,
        color: 'rgba(10,10,10,0.2)',
    },
    itemBody: {
        flex: 1,
    },
    itemName: {
        fontFamily: Fonts.extraBold,
        fontSize: 15,
        lineHeight: 20,
        letterSpacing: -0.3,
        color: Colors.ink,
    },
    itemMeta: {
        marginTop: 2,
        fontFamily: Fonts.medium,
        fontSize: 13,
        color: Colors.ink3,
    },
    itemActions: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        marginTop: 10,
    },
    itemTotal: {
        fontFamily: Fonts.extraBold,
        fontSize: 15,
        color: Colors.ink,
    },
    sectionHead: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginBottom: 14,
    },
    sectionTitle: {
        fontFamily: Fonts.extraBold,
        fontSize: 18,
        letterSpacing: -0.4,
        color: Colors.ink,
    },
    summary: {
        backgroundColor: Colors.surface,
        borderColor: Colors.surface,
    },
    summaryRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        marginBottom: 10,
    },
    summaryLabel: {
        fontFamily: Fonts.medium,
        fontSize: 15,
        color: Colors.ink2,
    },
    summaryValue: {
        fontFamily: Fonts.semiBold,
        fontSize: 15,
        color: Colors.ink,
    },
    free: {
        color: Colors.green,
    },
    totalRow: {
        marginTop: 4,
        paddingTop: 14,
        borderTopWidth: 1,
        borderTopColor: Colors.line,
    },
    totalLabel: {
        fontFamily: Fonts.extraBold,
        fontSize: 18,
        color: Colors.ink,
    },
    totalValue: {
        fontFamily: Fonts.extraBold,
        fontSize: 20,
        letterSpacing: -0.5,
        color: Colors.ink,
    },
    note: {
        marginTop: 4,
        fontFamily: Fonts.regular,
        fontSize: 12.5,
        color: Colors.ink3,
    },
    checkout: {
        marginHorizontal: 16,
        marginTop: 4,
    },
    secure: {
        marginTop: 12,
        fontFamily: Fonts.medium,
        fontSize: 12.5,
        lineHeight: 18,
        color: Colors.ink3,
        textAlign: 'center',
    },
});
