import React, { useEffect, useState } from 'react';
import { Platform, Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import AuthLayout from '../../components/auth/AuthLayout';
import AuthInput from '../../components/auth/AuthInput';
import FormBanner from '../../components/auth/FormBanner';
import PrimaryButton from '../../components/shared/PrimaryButton';
import { CheckCircleIcon } from '../../components/shared/Icons';
import NavigationService from '../../navigations/navigationService';
import { clearAuthStatus, getSignupStart } from '../../actions/authAction';
import { Screens } from '../../utils/strings';
import {
    validateEmail,
    validateFullName,
    validatePassword,
    validatePhone,
} from '../../utils/validation';
import styles from './style';

// iOS "Automatic Strong Password" kicks in for `newPassword` fields and steals
// focus from the other inputs (Name / Email blur as soon as they're tapped).
// `oneTimeCode` is the standard workaround to keep iOS autofill out of the form.
const PASSWORD_CONTENT_TYPE = Platform.OS === 'ios' ? 'oneTimeCode' : 'none';

const Signup = ({ componentId }) => {
    const dispatch = useDispatch();
    const { loading, error, message } = useSelector(state => state.auth);

    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [phone, setPhone] = useState('');
    const [password, setPassword] = useState('');
    const [confirm, setConfirm] = useState('');
    const [errors, setErrors] = useState({});

    useEffect(() => {
        NavigationService.setCurrentScreen(Screens.SIGNUP);
        dispatch(clearAuthStatus());
        return () => {
            dispatch(clearAuthStatus());
        };
    }, [dispatch]);

    const goBack = () => NavigationService.pop(componentId);

    const onSubmit = () => {
        const next = {
            fullName: validateFullName(fullName),
            email: validateEmail(email),
            phone: validatePhone(phone),
            password: validatePassword(password),
            confirm: confirm === password ? null : 'Passwords do not match.',
        };
        setErrors(next);
        if (Object.values(next).some(Boolean)) return;

        dispatch(
            getSignupStart({
                fullName,
                email,
                password,
                phone: phone.replace(/[\s-]/g, '') || undefined,
            }),
        );
    };

    // Signed up, waiting on email confirmation: show the notice and a way back.
    const awaitingConfirmation = !!message && !error;

    return (
        <AuthLayout
            onBack={goBack}
            eyebrow="Create account"
            title="Order supplies in minutes."
            subtitle="Search local suppliers and get materials delivered to your jobsite, or ready for pickup nearby."
        >
            <FormBanner error={error} message={message} />

            {awaitingConfirmation ? (
                <PrimaryButton title="Back to log in" onPress={goBack} />
            ) : (
                <>
                    <AuthInput
                        label="Full name"
                        value={fullName}
                        onChangeText={setFullName}
                        error={errors.fullName}
                        placeholder="Jane Doe"
                        autoCapitalize="words"
                        autoComplete="name"
                        textContentType="name"
                        editable={!loading}
                    />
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
                        editable={!loading}
                    />
                    <AuthInput
                        label="Phone (optional)"
                        value={phone}
                        onChangeText={setPhone}
                        error={errors.phone}
                        placeholder="+14165550123"
                        keyboardType="phone-pad"
                        autoComplete="tel"
                        textContentType="telephoneNumber"
                        editable={!loading}
                    />
                    <AuthInput
                        label="Password"
                        value={password}
                        onChangeText={setPassword}
                        error={errors.password}
                        placeholder="At least 8 characters"
                        secureTextEntry
                        autoCapitalize="none"
                        autoComplete="off"
                        textContentType={PASSWORD_CONTENT_TYPE}
                        editable={!loading}
                    />
                    <AuthInput
                        label="Confirm password"
                        value={confirm}
                        onChangeText={setConfirm}
                        error={errors.confirm}
                        placeholder="Repeat your password"
                        secureTextEntry
                        autoCapitalize="none"
                        autoComplete="off"
                        textContentType={PASSWORD_CONTENT_TYPE}
                        returnKeyType="go"
                        editable={!loading}
                        onSubmitEditing={onSubmit}
                    />

                    <View style={styles.offer}>
                        <CheckCircleIcon />
                        <Text style={styles.offerText}>
                            <Text style={styles.offerBold}>$0 delivery fee</Text> · first order
                        </Text>
                    </View>

                    <PrimaryButton title="Create account" onPress={onSubmit} loading={loading} />

                    <View style={styles.loginRow}>
                        <Text style={styles.loginText}>Already have an account? </Text>
                        <TouchableOpacity onPress={goBack} disabled={loading} hitSlop={8}>
                            <Text style={styles.loginLink}>Log in</Text>
                        </TouchableOpacity>
                    </View>

                    <View style={styles.driverCard}>
                        <Text style={styles.driverEyebrow}>For drivers</Text>
                        <Text style={styles.driverTitle}>Deliver materials across your city.</Text>
                        <Text style={styles.driverText}>
                            Driver accounts are reviewed and approved by the InstaSupply team. Sign up as a
                            customer here; we'll upgrade your account once you're approved.
                        </Text>
                    </View>
                </>
            )}
        </AuthLayout>
    );
};

export default Signup;
