import { StyleSheet } from 'react-native';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

export default StyleSheet.create({
    list: {
        paddingBottom: 120,
    },
    filters: {
        flexDirection: 'row',
        gap: 8,
        paddingHorizontal: 16,
        paddingBottom: 14,
    },
    filter: {
        paddingVertical: 9,
        paddingHorizontal: 16,
        borderRadius: 999,
        backgroundColor: Colors.chip,
    },
    filterOn: {
        backgroundColor: Colors.ink,
    },
    filterText: {
        fontFamily: Fonts.bold,
        fontSize: 13.5,
        color: Colors.ink,
    },
    filterTextOn: {
        color: Colors.white,
    },
});
