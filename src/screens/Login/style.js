import { StyleSheet } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

export default StyleSheet.create({
    forgot: {
        alignSelf: 'flex-end',
        marginTop: -4,
        marginBottom: 22,
        marginRight: 4,
    },
    forgotText: {
        fontFamily: Fonts.semiBold,
        fontSize: 14,
        color: Colors.ink,
        textDecorationLine: 'underline',
    },
    divider: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        marginVertical: 26,
    },
    dividerLine: {
        flex: 1,
        height: 1,
        backgroundColor: Colors.line,
    },
    dividerText: {
        fontFamily: Fonts.mono,
        fontSize: 11,
        letterSpacing: 1.6,
        color: Colors.ink3,
    },
    trust: {
        flexDirection: 'row',
        alignItems: 'center',
        justifyContent: 'center',
        gap: 9,
        marginTop: 28,
    },
    trustText: {
        fontFamily: Fonts.medium,
        fontSize: 14.5,
        color: Colors.ink2,
    },
    trustBold: {
        fontFamily: Fonts.extraBold,
        color: Colors.ink,
    },
});
