import { StyleSheet } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

export default StyleSheet.create({
    scroll: {
        paddingBottom: 120,
    },
    flex: {
        flex: 1,
    },
    sectionTitle: {
        marginHorizontal: 20,
        marginTop: 4,
        marginBottom: 12,
        fontFamily: Fonts.extraBold,
        fontSize: 20,
        letterSpacing: -0.5,
        color: Colors.ink,
    },
    badgeOnline: {
        backgroundColor: Colors.greenSoft,
        color: Colors.green,
    },
    badgeOffline: {
        backgroundColor: Colors.chip,
        color: Colors.ink2,
    },
    toggleRow: {
        alignItems: 'center',
    },
    toggleLabel: {
        fontFamily: Fonts.semiBold,
        fontSize: 14.5,
        color: Colors.ink,
    },
    toggleHint: {
        marginTop: 2,
        fontFamily: Fonts.regular,
        fontSize: 12.5,
        lineHeight: 17,
        color: Colors.ink3,
    },
    warn: {
        color: Colors.red,
    },
    settingNote: {
        flex: 1,
        fontFamily: Fonts.regular,
        fontSize: 13,
        lineHeight: 19,
        color: Colors.ink3,
    },
});
