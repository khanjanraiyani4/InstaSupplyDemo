import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import AuthLayout from '../../components/auth/AuthLayout';
import AuthInput from '../../components/auth/AuthInput';
import FormBanner from '../../components/auth/FormBanner';
import PrimaryButton from '../../components/shared/PrimaryButton';
import { CheckCircleIcon } from '../../components/shared/Icons';
import NavigationService from '../../navigations/navigationService';
import { clearAuthStatus, getLoginStart } from '../../actions/authAction';
import { Screens } from '../../utils/strings';
import { validateEmail } from '../../utils/validation';
import styles from './style';

const Login = ({ componentId }) => {
    const dispatch = useDispatch();
    const { loading, error, message } = useSelector(state => state.auth);

    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [errors, setErrors] = useState({});

    useEffect(() => {
        NavigationService.setCurrentScreen(Screens.LOGIN);
        dispatch(clearAuthStatus());
    }, [dispatch]);

    const onSubmit = () => {
        const next = {
            email: validateEmail(email),
            password: password ? null : 'Password is required.',
        };
        setErrors(next);
        if (next.email || next.password) return;

        dispatch(getLoginStart({ email, password }));
    };

    const goTo = (screen) => {
        dispatch(clearAuthStatus());
        NavigationService.navigationPush(componentId, screen, {}, {
            topBar: { visible: false },
            layout: { componentBackgroundColor: '#FFFFFF' },
        });
    };

    return (
        <AuthLayout
            eyebrow="The construction supply marketplace"
            title="Welcome back."
            subtitle="Log in to order building supplies to your jobsite."
        >
            <FormBanner error={error} message={message} />

            <AuthInput
                label="Email"
                value={email}
                onChangeText={setEmail}
                error={errors.email}
                placeholder="you@company.com"
                keyboardType="email-address"
                autoCapitalize="none"
                autoComplete="email"
                textContentType="emailAddress"
                returnKeyType="next"
                editable={!loading}
            />
            <AuthInput
                label="Password"
                value={password}
                onChangeText={setPassword}
                error={errors.password}
                placeholder="Your password"
                secureTextEntry
                autoCapitalize="none"
                autoComplete="password"
                textContentType="password"
                returnKeyType="go"
                editable={!loading}
                onSubmitEditing={onSubmit}
            />

            <TouchableOpacity
                style={styles.forgot}
                onPress={() => goTo(Screens.FORGOT_PASSWORD)}
                disabled={loading}
                hitSlop={8}
            >
                <Text style={styles.forgotText}>Forgot password?</Text>
            </TouchableOpacity>

            <PrimaryButton title="Log in" onPress={onSubmit} loading={loading} />

            <View style={styles.divider}>
                <View style={styles.dividerLine} />
                <Text style={styles.dividerText}>NEW TO INSTASUPPLY?</Text>
                <View style={styles.dividerLine} />
            </View>

            <PrimaryButton
                title="Create an account"
                variant="ghost"
                onPress={() => goTo(Screens.SIGNUP)}
                disabled={loading}
            />

            <View style={styles.trust}>
                <CheckCircleIcon />
                <Text style={styles.trustText}>
                    <Text style={styles.trustBold}>100+ suppliers</Text> onboard across the GTA
                </Text>
            </View>
        </AuthLayout>
    );
};

export default Login;
