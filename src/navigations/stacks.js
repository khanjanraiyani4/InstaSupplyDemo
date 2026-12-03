import { Screens } from '../utils/strings';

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
