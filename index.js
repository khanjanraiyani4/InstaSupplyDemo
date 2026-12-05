/**
 * @format
 */

import { Navigation } from 'react-native-navigation';
import { registerScreens } from './src/navigations';
import { store, persistor } from './src/reducers/store';
import { restoreSessionStart } from './src/actions/authAction';
import { registerBackgroundHandlers } from './src/notifications/push';

if (__DEV__) {
    require('./ReactotronConfig');
}

// Push notifications in the background / app closed (must be registered
// before the app renders, outside React).
registerBackgroundHandlers();

// Register all screens
registerScreens();

// App launched listener
Navigation.events().registerAppLaunchedListener(() => {
    let decided = false;
    let unsubscribe;

    const decideOnceReady = () => {
        if (decided || !persistor.getState().bootstrapped) return;
        decided = true;
        if (unsubscribe) unsubscribe();
        // authSaga restores the Supabase session and sets the root (Home or Login).
        store.dispatch(restoreSessionStart());
    };

    // Set the root exactly once, and only after redux-persist has rehydrated.
    // Calling setRoot twice in a row can drop the second call on iOS.
    // Subscribe BEFORE checking so rehydration finishing in between isn't missed.
    unsubscribe = persistor.subscribe(decideOnceReady);
    decideOnceReady();
});

Navigation.events().registerNavigationButtonPressedListener(({ buttonId }) => {
    if (buttonId === 'close') {
        Navigation.dismissAllModals();
    }
});
