import React from 'react';
import Svg, { Circle, Path } from 'react-native-svg';

import { Colors } from '../../utils/colors';

export const CheckCircleIcon = ({ size = 18, color = Colors.green }) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Circle cx={12} cy={12} r={10} fill={color} />
        <Path
            d="m7.5 12.5 3 3 6-6.5"
            stroke={Colors.white}
            strokeWidth={2.4}
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </Svg>
);

export const BackIcon = ({ size = 20, color = Colors.ink }) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Path
            d="M15 5l-7 7 7 7"
            stroke={color}
            strokeWidth={2.2}
            strokeLinecap="round"
            strokeLinejoin="round"
        />
    </Svg>
);

export const AlertIcon = ({ size = 18, color = Colors.red }) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill="none">
        <Circle cx={12} cy={12} r={10} fill={color} />
        <Path d="M12 7v6" stroke={Colors.white} strokeWidth={2.4} strokeLinecap="round" />
        <Circle cx={12} cy={16.6} r={1.4} fill={Colors.white} />
    </Svg>
);
