import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Svg, { Circle, G, Path } from 'react-native-svg';

import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';

const ARC = 'M 0 0 C 0 -48 40 -70 70 -58';

// The three-arc InstaSupply mark (same paths as the site's header logo).
export const LogoMark = ({ size = 25, color = Colors.ink }) => (
    <Svg width={size} height={size} viewBox="-16 -16 232 232" fill="none">
        <G
            transform="translate(100,100)"
            stroke={color}
            strokeWidth={30}
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <Path d={ARC} />
            <Path d={ARC} transform="rotate(120)" />
            <Path d={ARC} transform="rotate(240)" />
            <Circle cx={0} cy={0} r={15} fill={color} stroke="none" />
        </G>
    </Svg>
);

// Mark + "InstaSupply" wordmark, as in the site header.
const BrandLogo = ({ size = 25, color = Colors.ink }) => (
    <View style={styles.row}>
        <LogoMark size={size} color={color} />
        <Text style={[styles.name, { color, fontSize: size * 0.84 }]}>InstaSupply</Text>
    </View>
);

const styles = StyleSheet.create({
    row: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 10,
    },
    name: {
        fontFamily: Fonts.bold,
        letterSpacing: -0.6,
    },
});

export default BrandLogo;
