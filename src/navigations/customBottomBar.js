import React from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useSelector } from 'react-redux';

import { CartIcon, HomeIcon, OrdersIcon, UserIcon } from '../components/shared/Icons';
import { Colors } from '../utils/colors';
import { Fonts } from '../utils/typography';
import { TabIndex } from '../utils/strings';

const TAB_DEFS = [
    { key: TabIndex.HOME, label: 'Home', Icon: HomeIcon },
    { key: TabIndex.CART, label: 'Cart', Icon: CartIcon },
    { key: TabIndex.ORDERS, label: 'Orders', Icon: OrdersIcon },
    { key: TabIndex.PROFILE, label: 'Profile', Icon: UserIcon },
];

export const TAB_BAR_HEIGHT = 62;

// White bar with a hairline top border (instasupply.ca nav style): active tab
// in ink, inactive in grey, cart count as a black pill.
export default function CustomBottomBar({ activeTab = 0, onTabPress }) {
    const insets = useSafeAreaInsets();
    const cartCount = useSelector(state =>
        state.cart.items.reduce((n, i) => n + i.quantity, 0),
    );

    return (
        <View style={[styles.container, { paddingBottom: Math.max(insets.bottom, 10) }]}>
            <View style={styles.bar} accessibilityRole="tablist">
                {TAB_DEFS.map(({ key, label, Icon }) => {
                    const on = activeTab === key;
                    const showBadge = key === TabIndex.CART && cartCount > 0;
                    return (
                        <TouchableOpacity
                            key={key}
                            style={styles.tab}
                            onPress={() => onTabPress?.(key)}
                            activeOpacity={0.7}
                            accessibilityRole="tab"
                            accessibilityState={{ selected: on }}
                            accessibilityLabel={showBadge ? `${label}, ${cartCount} items` : label}
                        >
                            <View>
                                <Icon
                                    size={24}
                                    color={on ? Colors.ink : Colors.ink3}
                                    strokeWidth={on ? 2.3 : 1.9}
                                />
                                {showBadge && (
                                    <View style={styles.badge}>
                                        <Text style={styles.badgeText}>
                                            {cartCount > 99 ? '99+' : cartCount}
                                        </Text>
                                    </View>
                                )}
                            </View>
                            <Text style={[styles.label, on && styles.labelActive]}>{label}</Text>
                        </TouchableOpacity>
                    );
                })}
            </View>
        </View>
    );
}

const styles = StyleSheet.create({
    container: {
        backgroundColor: Colors.white,
        borderTopWidth: 1,
        borderTopColor: Colors.line,
    },
    bar: {
        flexDirection: 'row',
        height: TAB_BAR_HEIGHT,
        paddingTop: 8,
    },
    tab: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        gap: 4,
    },
    label: {
        fontFamily: Fonts.semiBold,
        fontSize: 11.5,
        color: Colors.ink3,
    },
    labelActive: {
        fontFamily: Fonts.bold,
        color: Colors.ink,
    },
    badge: {
        position: 'absolute',
        top: -6,
        right: -12,
        minWidth: 19,
        height: 19,
        paddingHorizontal: 5,
        borderRadius: 999,
        backgroundColor: Colors.ink,
        borderWidth: 2,
        borderColor: Colors.white,
        alignItems: 'center',
        justifyContent: 'center',
    },
    badgeText: {
        fontFamily: Fonts.extraBold,
        fontSize: 10,
        color: Colors.white,
    },
});
