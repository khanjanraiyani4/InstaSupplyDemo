export const Screens = {
    // Auth
    LOGIN: 'Login',
    SIGNUP: 'Signup',
    FORGOT_PASSWORD: 'ForgotPassword',
    PHONE_VERIFY: 'PhoneVerify',
    // Customer
    MAIN_TABS: 'MainTabs',
    ORDER_DETAILS: 'OrderDetails',
    // Driver
    DRIVER_TABS: 'DriverTabs',
    // Demo
    HOME: 'Home',
    DETAILS: 'Details',
};

// Customer bottom-tab indices — must match SCREENS in MainTabs and TAB_DEFS in
// customBottomBar.
export const TabIndex = {
    HOME: 0,
    CART: 1,
    ORDERS: 2,
    PROFILE: 3,
};

// Driver bottom-tab indices — must match SCREENS in DriverTabs and
// DRIVER_TAB_DEFS in driverBottomBar.
export const DriverTabIndex = {
    HOME: 0,
    ACTIVE: 1,
    HISTORY: 2,
    PROFILE: 3,
};
