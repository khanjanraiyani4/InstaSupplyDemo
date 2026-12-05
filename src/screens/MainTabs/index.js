import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';

import CustomBottomBar from '../../navigations/customBottomBar';
import NavigationService from '../../navigations/navigationService';
import { clearPlacedOrder } from '../../actions/orderAction';
import { notificationHandled } from '../../actions/notificationAction';
import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';
import { formatPrice } from '../../utils/money';
import { Screens, TabIndex } from '../../utils/strings';

import Home from '../Home';
import Cart from '../Cart';
import Orders from '../Orders';
import Profile from '../Profile';

// Order must match TabIndex.
const SCREENS = [Home, Cart, Orders, Profile];

// "View cart" pill shown above the tab bar on Home while the cart has items.
const CartBar = ({ onOpen }) => {
    const items = useSelector(state => state.cart.items);
    const count = items.reduce((n, i) => n + i.quantity, 0);
    if (!count) return null;
    const total = items.reduce((s, i) => s + i.price * i.quantity, 0);

    return (
        <TouchableOpacity
            style={styles.cartBar}
            onPress={onOpen}
            activeOpacity={0.9}
            accessibilityRole="button"
            accessibilityLabel={`View cart, ${count} items, ${formatPrice(total)}`}
        >
            <View style={styles.cartCount}>
                <Text style={styles.cartCountText}>{count}</Text>
            </View>
            <Text style={styles.cartLabel}>View cart</Text>
            <Text style={styles.cartTotal}>{formatPrice(total)}</Text>
        </TouchableOpacity>
    );
};

/**
 * Customer root: renders the active tab plus the custom JS bottom bar (same
 * approach as the Haus des Döners app). Pushed screens use this componentId.
 */
const MainTabs = (props) => {
    const dispatch = useDispatch();
    const [activeTab, setActiveTab] = useState(TabIndex.HOME);
    const lastPlacedOrderId = useSelector(state => state.order.lastPlacedOrderId);
    const pendingOpen = useSelector(state => state.notification.pendingOpen);
    const { componentId } = props;

    // Tapped push notification (any app state) → that order's tracking screen.
    useEffect(() => {
        if (!pendingOpen) return;
        dispatch(notificationHandled());
        if (pendingOpen.role === 'driver' || !pendingOpen.order_id) return;
        setActiveTab(TabIndex.ORDERS);
        NavigationService.popToRoot(componentId);
        NavigationService.pushScreen(componentId, Screens.ORDER_DETAILS, { orderId: pendingOpen.order_id });
    }, [pendingOpen, componentId, dispatch]);

    // Order placed (payment confirmed by the server) → land on Orders and open the new order's tracking screen.
    useEffect(() => {
        if (!lastPlacedOrderId) return;
        dispatch(clearPlacedOrder());
        setActiveTab(TabIndex.ORDERS);
        NavigationService.pushScreen(componentId, Screens.ORDER_DETAILS, {
            orderId: lastPlacedOrderId,
            justPlaced: true,
        });
    }, [lastPlacedOrderId, componentId, dispatch]);

    const ActiveScreen = SCREENS[activeTab];

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <View style={styles.content}>
                <ActiveScreen {...props} onNavigateTab={setActiveTab} />
            </View>
            {activeTab === TabIndex.HOME && <CartBar onOpen={() => setActiveTab(TabIndex.CART)} />}
            <CustomBottomBar activeTab={activeTab} onTabPress={setActiveTab} />
        </SafeAreaView>
    );
};

const styles = StyleSheet.create({
    container: {
        flex: 1,
        backgroundColor: Colors.white,
    },
    content: {
        flex: 1,
    },
    cartBar: {
        position: 'absolute',
        left: 16,
        right: 16,
        bottom: 96,
        flexDirection: 'row',
        alignItems: 'center',
        minHeight: 56,
        paddingLeft: 8,
        paddingRight: 22,
        borderRadius: 999,
        backgroundColor: Colors.ink,
        shadowColor: '#000',
        shadowOpacity: 0.22,
        shadowRadius: 24,
        shadowOffset: { width: 0, height: 12 },
        elevation: 8,
    },
    cartCount: {
        minWidth: 40,
        height: 40,
        paddingHorizontal: 8,
        borderRadius: 20,
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: 'rgba(255,255,255,0.14)',
    },
    cartCountText: {
        fontFamily: Fonts.extraBold,
        fontSize: 15,
        color: Colors.white,
    },
    cartLabel: {
        flex: 1,
        marginLeft: 12,
        fontFamily: Fonts.bold,
        fontSize: 16,
        color: Colors.white,
    },
    cartTotal: {
        fontFamily: Fonts.extraBold,
        fontSize: 16,
        color: Colors.white,
    },
});

export default MainTabs;
