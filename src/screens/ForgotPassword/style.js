import { StyleSheet } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

export default StyleSheet.create({
    submit: {
        marginTop: 8,
    },
    backRow: {
        flexDirection: 'row',
        justifyContent: 'center',
        marginTop: 22,
    },
    backText: {
        fontFamily: Fonts.medium,
        fontSize: 14.5,
        color: Colors.ink2,
    },
    backLink: {
        fontFamily: Fonts.bold,
        fontSize: 14.5,
        color: Colors.ink,
        textDecorationLine: 'underline',
    },
});
