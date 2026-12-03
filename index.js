/**
 * @format
 */

import { Navigation } from 'react-native-navigation';
import { registerScreens } from './src/navigations';
import NavigationService from './src/navigations/navigationService';
import { persistor } from './src/reducers/store';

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
        NavigationService.startMainFlow();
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
