import { Screens } from '../utils/strings';

// Auth Stack — before login. Signup / Forgot Password are pushed onto it.
export const authStack = {
    root: {
        stack: {
            id: 'AUTH_STACK',
            children: [
                {
                    component: {
                        name: Screens.LOGIN,
                        options: {
                            topBar: {
                                visible: false,
                            },
                            statusBar: {
                                style: 'dark',
                                backgroundColor: '#FFFFFF',
                            },
                            layout: {
                                componentBackgroundColor: '#FFFFFF',
                            },
                        },
                    },
                },
            ],
        },
    },
};

// Main app flow — a single stack with Home as its root.
export const mainStack = {
    root: {
        stack: {
            id: 'MAIN_STACK',
            children: [
                {
                    component: {
                        name: Screens.HOME,
                        options: {
                            topBar: {
                                title: {
                                    text: 'InstaSupply',
                                },
                            },
                        },
                    },
                },
            ],
        },
    },
};
