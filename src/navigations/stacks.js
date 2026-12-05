import { Screens } from '../utils/strings';
import { Colors } from '../utils/colors';

const whiteScreen = {
    topBar: {
        visible: false,
    },
    statusBar: {
        style: 'dark',
        backgroundColor: Colors.white,
    },
    layout: {
        componentBackgroundColor: Colors.white,
    },
};

// Auth Stack — before login. Signup / Forgot Password are pushed onto it.
export const authStack = {
    root: {
        stack: {
            id: 'AUTH_STACK',
            children: [
                {
                    component: {
                        name: Screens.LOGIN,
                        options: whiteScreen,
                    },
                },
            ],
        },
    },
};

// Sign-in step 2 — the phone code, after the password was accepted.
export const phoneVerifyStack = {
    root: {
        stack: {
            id: 'PHONE_VERIFY_STACK',
            children: [
                {
                    component: {
                        name: Screens.PHONE_VERIFY,
                        options: whiteScreen,
                    },
                },
            ],
        },
    },
};

// Customer flow — a single MainTabs component renders the active tab plus the
// custom (JS) bottom bar, like the Haus des Döners app. Order details are
// pushed onto this stack.
export const customerStack = {
    root: {
        stack: {
            id: 'CUSTOMER_STACK',
            children: [
                {
                    component: {
                        name: Screens.MAIN_TABS,
                        options: whiteScreen,
                    },
                },
            ],
        },
    },
};

// Driver flow — DriverTabs renders the active tab plus the driver bottom bar.
export const driverStack = {
    root: {
        stack: {
            id: 'DRIVER_STACK',
            children: [
                {
                    component: {
                        name: Screens.DRIVER_TABS,
                        options: whiteScreen,
                    },
                },
            ],
        },
    },
};

// Options for screens pushed on top of the tabs (e.g. order details).
export const pushedScreenOptions = whiteScreen;
