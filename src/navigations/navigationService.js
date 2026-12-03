import { Navigation } from 'react-native-navigation';
import { authStack, mainStack } from './stacks';

// Track current screen name
let currentScreenName = null;

// Set current screen name (call from screen components)
function setCurrentScreen(screenName) {
    currentScreenName = screenName;
}

// Get current screen name
function getCurrentScreen() {
    return currentScreenName;
}

// Go to auth flow (Login)
function startAuthFlow() {
    Navigation.setRoot(authStack);
}

// Go to main app flow
function startMainFlow() {
    Navigation.setRoot(mainStack);
}

// Push a new screen
export function navigationPush(
    componentId,
    screenName,
    passProps = {},
    options = {},
) {
    Navigation.push(componentId, {
        component: {
            name: screenName,
            passProps,
            options,
        },
    });
}

// Pop current screen
function pop(componentId) {
    Navigation.pop(componentId);
}

// Pop to root
function popToRoot(componentId) {
    Navigation.popToRoot(componentId);
}

// Show modal
function showModal(screenName, passProps = {}, options = {}) {
    Navigation.showModal({
        stack: {
            children: [
                {
                    component: {
                        name: screenName,
                        passProps,
                        options: {
                            topBar: {
                                title: {
                                    text: options.title || '',
                                },
                                leftButtons: [
                                    {
                                        id: 'close',
                                        text: 'Close',
                                    },
                                ],
                            },
                            ...options,
                        },
                    },
                },
            ],
        },
    });
}

// Dismiss modal
function dismissModal(componentId) {
    Navigation.dismissModal(componentId);
}

// Dismiss all modals
function dismissAllModals() {
    Navigation.dismissAllModals();
}

// Dismiss overlay
function dismissOverlay(componentId) {
    Navigation.dismissOverlay(componentId);
}

// Merge options
function mergeOptions(componentId, options) {
    Navigation.mergeOptions(componentId, options);
}

// Update top bar title
function updateTitle(componentId, title) {
    Navigation.mergeOptions(componentId, {
        topBar: {
            title: {
                text: title,
            },
        },
    });
}

// Show / Hide top bar
function setTopBarVisible(componentId, visible) {
    Navigation.mergeOptions(componentId, {
        topBar: {
            visible,
        },
    });
}

// Export as a single service object
export default {
    startAuthFlow,
    startMainFlow,
    navigationPush,
    pop,
    popToRoot,
    showModal,
    dismissModal,
    dismissAllModals,
    dismissOverlay,
    mergeOptions,
    updateTitle,
    setTopBarVisible,
    setCurrentScreen,
    getCurrentScreen,
};
