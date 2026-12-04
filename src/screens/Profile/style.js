import { StyleSheet } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

export default StyleSheet.create({
    scroll: {
        paddingBottom: 32,
    },
    flex: {
        flex: 1,
    },
    identity: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 16,
        marginHorizontal: 16,
        marginBottom: 14,
        padding: 18,
        borderRadius: 22,
        backgroundColor: Colors.surface,
    },
    avatar: {
        width: 64,
        height: 64,
        borderRadius: 32,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: Colors.ink,
    },
    avatarText: {
        fontFamily: Fonts.extraBold,
        fontSize: 22,
        letterSpacing: -0.5,
        color: Colors.white,
    },
    name: {
        fontFamily: Fonts.extraBold,
        fontSize: 20,
        letterSpacing: -0.5,
        color: Colors.ink,
    },
    email: {
        marginTop: 2,
        fontFamily: Fonts.medium,
        fontSize: 14,
        color: Colors.ink2,
    },
    badges: {
        flexDirection: 'row',
        flexWrap: 'wrap',
        gap: 6,
        marginTop: 10,
    },
    roleBadge: {
        overflow: 'hidden',
        paddingVertical: 4,
        paddingHorizontal: 11,
        borderRadius: 999,
        backgroundColor: Colors.white,
        fontFamily: Fonts.extraBold,
        fontSize: 12,
        color: Colors.ink,
    },
    card: {
        marginHorizontal: 16,
        marginBottom: 14,
        paddingHorizontal: 18,
        paddingVertical: 16,
        borderRadius: 22,
        borderWidth: 1,
        borderColor: Colors.line,
        backgroundColor: Colors.white,
    },
    cardTitle: {
        marginBottom: 6,
        fontFamily: Fonts.extraBold,
        fontSize: 18,
        letterSpacing: -0.4,
        color: Colors.ink,
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        gap: 16,
        paddingVertical: 13,
        borderBottomWidth: 1,
        borderBottomColor: Colors.line2,
    },
    rowLast: {
        borderBottomWidth: 0,
        paddingBottom: 2,
    },
    rowLabel: {
        fontFamily: Fonts.medium,
        fontSize: 14.5,
        color: Colors.ink2,
    },
    rowValue: {
        flexShrink: 1,
        fontFamily: Fonts.semiBold,
        fontSize: 14.5,
        color: Colors.ink,
        textAlign: 'right',
    },
    statCard: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 14,
    },
    statNumber: {
        fontFamily: Fonts.extraBold,
        fontSize: 40,
        letterSpacing: -1.6,
        color: Colors.ink,
    },
    statLabel: {
        flex: 1,
        fontFamily: Fonts.medium,
        fontSize: 14.5,
        lineHeight: 20,
        color: Colors.ink2,
    },
    noteCard: {
        borderColor: Colors.surface,
        backgroundColor: Colors.surface,
    },
    noteEyebrow: {
        marginBottom: 8,
        fontFamily: Fonts.mono,
        fontSize: 11,
        letterSpacing: 1.8,
        textTransform: 'uppercase',
        color: Colors.ink3,
    },
    noteText: {
        fontFamily: Fonts.regular,
        fontSize: 14.5,
        lineHeight: 21,
        color: Colors.ink2,
    },
    actions: {
        marginHorizontal: 16,
        marginTop: 8,
    },
});
