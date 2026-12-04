import { StyleSheet } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

export default StyleSheet.create({
    safeArea: {
        flex: 1,
        backgroundColor: Colors.white,
    },
    content: {
        flex: 1,
        padding: 24,
    },
    hero: {
        flex: 1,
        justifyContent: 'center',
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
        fontSize: 38,
        lineHeight: 40,
        letterSpacing: -1.6,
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
