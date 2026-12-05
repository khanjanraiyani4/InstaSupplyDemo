import React, { useCallback, useEffect, useState } from 'react';
import { StyleSheet, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';

import DriverBottomBar from '../../navigations/driverBottomBar';
import {
    clearDriverError,
    dismissDriverNotice,
    driverSessionStart,
    driverSessionStop,
    getDriverDashboardStart,
    selectDelivery,
} from '../../actions/driverAction';
import { Colors } from '../../utils/colors';
import { Fonts } from '../../utils/typography';
import { DriverTabIndex } from '../../utils/strings';
import { notificationHandled } from '../../actions/notificationAction';

import DriverHome from '../DriverHome';
import DriverActive from '../DriverActive';
import DriverHistory from '../DriverHistory';
import DriverProfile from '../DriverProfile';

// Order must match DriverTabIndex.
const SCREENS = [DriverHome, DriverActive, DriverHistory, DriverProfile];

// "New delivery assigned" banner (Realtime), shown above the tab bar.
const NewDeliveryBanner = ({ onOpen }) => {
    const dispatch = useDispatch();
    const notice = useSelector(state => state.driver.notice);
    if (!notice) return null;
    const count = notice.deliveryIds.length;

    return (
        <View style={styles.banner} accessibilityLiveRegion="assertive">
            <TouchableOpacity
                style={styles.bannerBody}
                onPress={() => onOpen(notice.deliveryIds[0])}
                accessibilityRole="button"
            >
                <Text style={styles.bannerTitle}>
                    {count === 1 ? 'New delivery assigned' : `${count} new deliveries assigned`}
                </Text>
                <Text style={styles.bannerText}>Tap to view the route.</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => dispatch(dismissDriverNotice())} hitSlop={10} accessibilityLabel="Dismiss">
                <Text style={styles.bannerClose}>✕</Text>
            </TouchableOpacity>
        </View>
    );
};

/**
 * Driver root: active tab + driver bottom bar (same approach as MainTabs).
 * While mounted, the driver session runs: dashboard, Realtime, GPS, routes.
 */
const DriverTabs = (props) => {
    const dispatch = useDispatch();
    const [activeTab, setActiveTab] = useState(DriverTabIndex.HOME);

    useEffect(() => {
        dispatch(driverSessionStart());
        return () => dispatch(driverSessionStop());
    }, [dispatch]);

    const changeTab = (tab) => {
        dispatch(clearDriverError());
        setActiveTab(tab);
    };

    const openDelivery = useCallback(
        (deliveryId) => {
            dispatch(dismissDriverNotice());
            dispatch(selectDelivery(deliveryId));
            dispatch(clearDriverError());
            setActiveTab(DriverTabIndex.ACTIVE);
        },
        [dispatch],
    );

    // Tapped push notification (any app state): new delivery → Active tab;
    // cancelled → Home. The dashboard reloads so the delivery is there.
    const pendingOpen = useSelector(state => state.notification.pendingOpen);
    useEffect(() => {
        if (!pendingOpen) return;
        dispatch(notificationHandled());
        if (pendingOpen.role !== 'driver') return;
        dispatch(getDriverDashboardStart());
        if (pendingOpen.delivery_id && pendingOpen.kind !== 'delivery_cancelled') {
            openDelivery(pendingOpen.delivery_id);
        } else {
            setActiveTab(DriverTabIndex.HOME);
        }
    }, [pendingOpen, dispatch, openDelivery]);

    const ActiveScreen = SCREENS[activeTab];

    return (
        <SafeAreaView style={styles.container} edges={['top']}>
            <View style={styles.content}>
                <ActiveScreen {...props} onNavigateTab={changeTab} onOpenDelivery={openDelivery} />
            </View>
            <NewDeliveryBanner onOpen={openDelivery} />
            <DriverBottomBar activeTab={activeTab} onTabPress={changeTab} />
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
    banner: {
        position: 'absolute',
        left: 16,
        right: 16,
        bottom: 96,
        flexDirection: 'row',
        alignItems: 'center',
        gap: 12,
        paddingVertical: 14,
        paddingHorizontal: 18,
        borderRadius: 20,
        backgroundColor: Colors.green,
        shadowColor: '#000',
        shadowOpacity: 0.2,
        shadowRadius: 20,
        shadowOffset: { width: 0, height: 10 },
        elevation: 8,
    },
    bannerBody: {
        flex: 1,
    },
    bannerTitle: {
        fontFamily: Fonts.extraBold,
        fontSize: 16,
        color: Colors.white,
    },
    bannerText: {
        marginTop: 2,
        fontFamily: Fonts.medium,
        fontSize: 13.5,
        color: 'rgba(255,255,255,0.85)',
    },
    bannerClose: {
        fontFamily: Fonts.bold,
        fontSize: 16,
        color: Colors.white,
    },
});

export default DriverTabs;
