import React from 'react';
import { Navigation } from 'react-native-navigation';
import { Provider } from 'react-redux';
import { PersistGate } from 'redux-persist/integration/react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StripeProvider } from '@stripe/stripe-react-native';

import { Screens } from '../utils/strings';
import { store, persistor } from '../reducers/store';
import { STRIPE_KEY } from '../utils/stripeConfig';
import Home from '../screens/Home';
import Details from '../screens/Details';
import MainTabs from '../screens/MainTabs';
import OrderDetails from '../screens/OrderDetails';
import DriverTabs from '../screens/DriverTabs';
import Login from '../screens/Login';
import Signup from '../screens/Signup';
import ForgotPassword from '../screens/ForgotPassword';
import PhoneVerify from '../screens/PhoneVerify';

// Stripe needs a provider around any screen that opens the payment sheet
// (same approach as the Haus des Döners app). Skipped without a test key.
const WithStripe = ({ children }) =>
    STRIPE_KEY ? <StripeProvider publishableKey={STRIPE_KEY}>{children}</StripeProvider> : children;

// Every screen is its own React root in react-native-navigation, so each one
// is wrapped with the Redux store, persist gate, safe-area and Stripe providers.
const register = (name, Screen) => {
    Navigation.registerComponent(
        name,
        () => props => {
            return (
                <Provider store={store}>
                    <PersistGate persistor={persistor} loading={null}>
                        <SafeAreaProvider>
                            <WithStripe>
                                <Screen {...props} />
                            </WithStripe>
                        </SafeAreaProvider>
                    </PersistGate>
                </Provider>
            );
        },
        () => Screen,
    );
};

export function registerScreens() {
    register(Screens.LOGIN, Login);
    register(Screens.SIGNUP, Signup);
    register(Screens.FORGOT_PASSWORD, ForgotPassword);
    register(Screens.PHONE_VERIFY, PhoneVerify);
    register(Screens.MAIN_TABS, MainTabs);
    register(Screens.ORDER_DETAILS, OrderDetails);
    register(Screens.DRIVER_TABS, DriverTabs);
    register(Screens.HOME, Home);
    register(Screens.DETAILS, Details);
}

export const defaultOptions = {
    topBar: {
        visible: true,
        animate: true,
        title: {
            color: '#111827',
            fontSize: 18,
            fontWeight: 'bold',
        },
        background: {
            color: '#FFFFFF',
        },
        backButton: {
            color: '#059669',
        },
    },
    statusBar: {
        style: 'dark',
        backgroundColor: '#FFFFFF',
        drawBehind: false,
        visible: true,
    },
    layout: {
        componentBackgroundColor: '#F9FAFB',
        orientation: ['portrait'],
    },
    animations: {
        push: {
            enabled: true,
        },
        pop: {
            enabled: true,
        },
    },
};
Navigation.setDefaultOptions(defaultOptions);
