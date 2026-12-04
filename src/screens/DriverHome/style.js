import { StyleSheet } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

export default StyleSheet.create({
    scroll: {
        paddingBottom: 120, // room for the floating "new delivery" banner
    },
    banner: {
        marginHorizontal: 16,
    },
    sectionTitle: {
        marginHorizontal: 20,
        marginTop: 8,
        marginBottom: 12,
        fontFamily: Fonts.extraBold,
        fontSize: 20,
        letterSpacing: -0.5,
        color: Colors.ink,
    },
    stats: {
        flexDirection: 'row',
        gap: 10,
        marginHorizontal: 16,
        marginBottom: 18,
    },
    stat: {
        flex: 1,
        paddingVertical: 16,
        paddingHorizontal: 14,
        borderRadius: 18,
        backgroundColor: Colors.surface,
    },
    statValue: {
        fontFamily: Fonts.extraBold,
        fontSize: 24,
        letterSpacing: -0.8,
        color: Colors.ink,
    },
    statLabel: {
        marginTop: 4,
        fontFamily: Fonts.medium,
        fontSize: 12.5,
        color: Colors.ink2,
    },
});
