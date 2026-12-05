import { StyleSheet } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

export default StyleSheet.create({
    codeInput: {
        fontFamily: Fonts.mono,
        fontSize: 22,
        letterSpacing: 8,
    },
    row: {
        flexDirection: 'row',
        justifyContent: 'center',
        alignItems: 'center',
        gap: 6,
        marginTop: 22,
    },
    muted: {
        fontFamily: Fonts.medium,
        fontSize: 14,
        color: Colors.ink2,
    },
    link: {
        fontFamily: Fonts.semiBold,
        fontSize: 14,
        color: Colors.ink,
        textDecorationLine: 'underline',
    },
    linkDisabled: {
        color: Colors.ink3,
        textDecorationLine: 'none',
    },
    switch: {
        alignSelf: 'center',
        marginTop: 18,
    },
});
