import { StyleSheet } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

export default StyleSheet.create({
    list: {
        paddingBottom: 170, // clears the floating cart bar
    },
    row: {
        gap: 12,
        paddingHorizontal: 16,
    },
    cell: {
        flex: 1,
        maxWidth: '50%',
        marginBottom: 12,
    },
    topRow: {
        paddingHorizontal: 20,
        paddingTop: 10,
    },
    hero: {
        paddingHorizontal: 20,
        paddingTop: 26,
        paddingBottom: 20,
    },
    eyebrow: {
        marginBottom: 12,
        fontFamily: Fonts.mono,
        fontSize: 11.5,
        letterSpacing: 1.8,
        textTransform: 'uppercase',
        color: Colors.ink3,
    },
    title: {
        fontFamily: Fonts.extraBold,
        fontSize: 34,
        lineHeight: 36,
        letterSpacing: -1.5,
        color: Colors.ink,
    },
    trust: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        marginTop: 14,
    },
    trustText: {
        fontFamily: Fonts.medium,
        fontSize: 14,
        color: Colors.ink2,
    },
    trustBold: {
        fontFamily: Fonts.extraBold,
        color: Colors.ink,
    },
    searchbar: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
        marginHorizontal: 16,
        minHeight: 54,
        paddingLeft: 20,
        paddingRight: 16,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: Colors.line,
        backgroundColor: Colors.white,
        shadowColor: '#000',
        shadowOpacity: 0.08,
        shadowRadius: 22,
        shadowOffset: { width: 0, height: 10 },
        elevation: 3,
    },
    searchInput: {
        flex: 1,
        paddingVertical: 14,
        fontFamily: Fonts.medium,
        fontSize: 16,
        color: Colors.ink,
    },
    chips: {
        gap: 8,
        paddingHorizontal: 16,
        paddingTop: 18,
        paddingBottom: 6,
    },
    chip: {
        paddingVertical: 8,
        paddingHorizontal: 16,
        borderRadius: 999,
        borderWidth: 1,
        borderColor: Colors.line,
        backgroundColor: Colors.white,
    },
    chipActive: {
        borderColor: Colors.ink,
        backgroundColor: Colors.ink,
    },
    chipText: {
        fontFamily: Fonts.semiBold,
        fontSize: 14,
        color: Colors.ink,
    },
    chipTextActive: {
        color: Colors.white,
    },
    sectionTitle: {
        paddingHorizontal: 20,
        paddingTop: 18,
        paddingBottom: 14,
        fontFamily: Fonts.extraBold,
        fontSize: 22,
        letterSpacing: -0.6,
        color: Colors.ink,
    },
    loader: {
        marginTop: 40,
    },
});
