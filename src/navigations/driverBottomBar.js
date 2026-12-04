import React from 'react';
import { useSelector } from 'react-redux';

import { TabBar } from './customBottomBar';
import { ClockIcon, HomeIcon, RouteIcon, UserIcon } from '../components/shared/Icons';
import { isActiveDelivery } from '../utils/deliveryStatus';
import { DriverTabIndex } from '../utils/strings';

const DRIVER_TAB_DEFS = [
    { key: DriverTabIndex.HOME, label: 'Home', Icon: HomeIcon },
    { key: DriverTabIndex.ACTIVE, label: 'Active', Icon: RouteIcon },
    { key: DriverTabIndex.HISTORY, label: 'History', Icon: ClockIcon },
    { key: DriverTabIndex.PROFILE, label: 'Profile', Icon: UserIcon },
];

// Driver tabs, with the number of active deliveries on the Active tab.
export default function DriverBottomBar({ activeTab, onTabPress }) {
    const activeCount = useSelector(state => state.driver.deliveries.filter(isActiveDelivery).length);
    return (
        <TabBar
            tabs={DRIVER_TAB_DEFS}
            activeTab={activeTab}
            onTabPress={onTabPress}
            badges={{ [DriverTabIndex.ACTIVE]: activeCount }}
        />
    );
}
