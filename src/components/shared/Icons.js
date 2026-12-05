import React from 'react';
import Svg, { Circle, Path, Rect } from 'react-native-svg';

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

// ── Line icons (24px grid, 2px stroke — same style as the site's search icon) ──
const Line = ({ size, color, children, strokeWidth = 2 }) => (
    <Svg
        width={size}
        height={size}
        viewBox="0 0 24 24"
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
    >
        {children}
    </Svg>
);

export const HomeIcon = ({ size = 24, color = Colors.ink, strokeWidth }) => (
    <Line size={size} color={color} strokeWidth={strokeWidth}>
        <Path d="M3 10.5 12 3l9 7.5" />
        <Path d="M5 9.5V20a1 1 0 0 0 1 1h4v-6h4v6h4a1 1 0 0 0 1-1V9.5" />
    </Line>
);

export const CartIcon = ({ size = 24, color = Colors.ink, strokeWidth }) => (
    <Line size={size} color={color} strokeWidth={strokeWidth}>
        <Path d="M3 4h2.2l2.3 11.2a1.5 1.5 0 0 0 1.5 1.2h8.6a1.5 1.5 0 0 0 1.5-1.1L21 8H6.1" />
        <Circle cx={9.5} cy={20} r={1.3} />
        <Circle cx={17.5} cy={20} r={1.3} />
    </Line>
);

export const OrdersIcon = ({ size = 24, color = Colors.ink, strokeWidth }) => (
    <Line size={size} color={color} strokeWidth={strokeWidth}>
        <Path d="M6 3h12a1 1 0 0 1 1 1v17l-3-2-2.5 2-2.5-2-2.5 2-2.5-2-1 .7V4a1 1 0 0 1 1-1Z" />
        <Path d="M9 8h6M9 12h6" />
    </Line>
);

export const UserIcon = ({ size = 24, color = Colors.ink, strokeWidth }) => (
    <Line size={size} color={color} strokeWidth={strokeWidth}>
        <Circle cx={12} cy={8} r={4} />
        <Path d="M4 21c1.4-4 4.4-6 8-6s6.6 2 8 6" />
    </Line>
);

export const SearchIcon = ({ size = 18, color = Colors.ink }) => (
    <Line size={size} color={color} strokeWidth={2.2}>
        <Circle cx={11} cy={11} r={7} />
        <Path d="m20 20-3.2-3.2" />
    </Line>
);

export const PlusIcon = ({ size = 16, color = Colors.ink }) => (
    <Line size={size} color={color} strokeWidth={2.4}>
        <Path d="M12 5v14M5 12h14" />
    </Line>
);

export const MinusIcon = ({ size = 16, color = Colors.ink }) => (
    <Line size={size} color={color} strokeWidth={2.4}>
        <Path d="M5 12h14" />
    </Line>
);

export const TrashIcon = ({ size = 18, color = Colors.ink3 }) => (
    <Line size={size} color={color}>
        <Path d="M4 7h16M9 7V4h6v3M6.5 7l1 13h9l1-13" />
    </Line>
);

export const ChevronRightIcon = ({ size = 18, color = Colors.ink3 }) => (
    <Line size={size} color={color} strokeWidth={2.2}>
        <Path d="m9 5 7 7-7 7" />
    </Line>
);

export const PinIcon = ({ size = 18, color = Colors.ink }) => (
    <Line size={size} color={color}>
        <Path d="M12 21s7-6.2 7-12a7 7 0 0 0-14 0c0 5.8 7 12 7 12Z" />
        <Circle cx={12} cy={9} r={2.5} />
    </Line>
);

export const TruckIcon = ({ size = 18, color = Colors.ink }) => (
    <Line size={size} color={color}>
        <Path d="M3 6h11v10H3zM14 9h4l3 3.5V16h-7" />
        <Circle cx={7} cy={17.5} r={1.8} />
        <Circle cx={17} cy={17.5} r={1.8} />
    </Line>
);

// Filled lightning bolt used for delivery ETAs on instasupply.ca.
export const BoltIcon = ({ size = 14, color = '#1E9E5A' }) => (
    <Svg width={size} height={size} viewBox="0 0 24 24" fill={color}>
        <Path d="M13 2 4 14h6l-1 8 9-12h-6l1-8Z" />
    </Svg>
);

export const ClockIcon = ({ size = 24, color = Colors.ink, strokeWidth }) => (
    <Line size={size} color={color} strokeWidth={strokeWidth}>
        <Circle cx={12} cy={12} r={9} />
        <Path d="M12 7v5l3 2" />
    </Line>
);

export const RouteIcon = ({ size = 24, color = Colors.ink, strokeWidth }) => (
    <Line size={size} color={color} strokeWidth={strokeWidth}>
        <Circle cx={6} cy={18} r={2.5} />
        <Circle cx={18} cy={6} r={2.5} />
        <Path d="M8.5 18H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5" />
    </Line>
);

export const PhoneIcon = ({ size = 18, color = Colors.ink }) => (
    <Line size={size} color={color}>
        <Path d="M5 4h3.5l1.5 4.5-2 1.3a11 11 0 0 0 6.2 6.2l1.3-2 4.5 1.5V19a1.5 1.5 0 0 1-1.6 1.5A16.5 16.5 0 0 1 3.5 5.6 1.5 1.5 0 0 1 5 4Z" />
    </Line>
);

export const NavigateIcon = ({ size = 18, color = Colors.ink }) => (
    <Line size={size} color={color}>
        <Path d="m3 11 18-8-8 18-2-8-8-2Z" />
    </Line>
);

export const BoxIcon = ({ size = 18, color = Colors.ink }) => (
    <Line size={size} color={color}>
        <Path d="M3.5 7.5 12 3l8.5 4.5v9L12 21l-8.5-4.5v-9Z" />
        <Path d="M3.5 7.5 12 12l8.5-4.5M12 12v9" />
    </Line>
);

// Delivery truck seen from above, nose pointing up (north) — the live
// tracking marker rotates it to the driving direction.
export const VehicleTopIcon = ({ width = 24, color = Colors.green }) => (
    <Svg width={width} height={width * (44 / 24)} viewBox="0 0 24 44">
        {/* mirrors */}
        <Rect x={0.5} y={11} width={3} height={2.6} rx={1} fill="#0F3D29" />
        <Rect x={20.5} y={11} width={3} height={2.6} rx={1} fill="#0F3D29" />
        {/* body with a white outline so it reads on any map tile */}
        <Rect x={2.5} y={1.5} width={19} height={41} rx={5.5} fill={color} stroke="#FFFFFF" strokeWidth={1.6} />
        {/* headlights */}
        <Rect x={5} y={2.6} width={3.6} height={1.6} rx={0.8} fill="#FFF4C2" />
        <Rect x={15.4} y={2.6} width={3.6} height={1.6} rx={0.8} fill="#FFF4C2" />
        {/* windshield, cab roof, rear window */}
        <Path d="M5.4 9.5 Q12 7.4 18.6 9.5 L17.6 14 H6.4 Z" fill="#17252E" />
        <Rect x={6.4} y={14.6} width={11.2} height={6.2} rx={1.2} fill="#FFFFFF" opacity={0.18} />
        <Rect x={6.6} y={21.2} width={10.8} height={1.6} rx={0.8} fill="#17252E" />
        {/* cargo bed with supplies */}
        <Rect x={5.4} y={24.5} width={13.2} height={15.5} rx={1.6} fill="#000000" opacity={0.22} />
        <Rect x={7.2} y={26.4} width={4.4} height={5.2} rx={0.6} fill="#E9C46A" />
        <Rect x={12.4} y={26.4} width={4.4} height={5.2} rx={0.6} fill="#D9A441" />
        <Rect x={7.2} y={32.6} width={9.6} height={5.4} rx={0.6} fill="#C9B48A" />
    </Svg>
);
