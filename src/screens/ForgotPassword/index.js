import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import AuthLayout from '../../components/auth/AuthLayout';
import AuthInput from '../../components/auth/AuthInput';
import FormBanner from '../../components/auth/FormBanner';
import PrimaryButton from '../../components/shared/PrimaryButton';
import NavigationService from '../../navigations/navigationService';
import { clearAuthStatus, forgotPasswordStart } from '../../actions/authAction';
import { Screens } from '../../utils/strings';
import { validateEmail } from '../../utils/validation';
import styles from './style';

const ForgotPassword = ({ componentId }) => {
    const dispatch = useDispatch();
    const { loading, error, message } = useSelector(state => state.auth);

    const [email, setEmail] = useState('');
    const [emailError, setEmailError] = useState(null);

    useEffect(() => {
        NavigationService.setCurrentScreen(Screens.FORGOT_PASSWORD);
        dispatch(clearAuthStatus());
        return () => {
            dispatch(clearAuthStatus());
        };
    }, [dispatch]);

    const goBack = () => NavigationService.pop(componentId);

    const onSubmit = () => {
        const err = validateEmail(email);
        setEmailError(err);
        if (err) return;
        dispatch(forgotPasswordStart({ email }));
    };

    const sent = !!message && !error;

    return (
        <AuthLayout
            onBack={goBack}
            eyebrow="Account recovery"
            title="Reset your password."
            subtitle="Enter the email you use for InstaSupply and we'll send you a link to reset it."
        >
            <FormBanner error={error} message={message} />

            {sent ? (
                <PrimaryButton title="Back to log in" onPress={goBack} />
            ) : (
                <>
                    <AuthInput
                        label="Email"
                        value={email}
                        onChangeText={setEmail}
                        error={emailError}
                        placeholder="you@company.com"
                        keyboardType="email-address"
                        autoCapitalize="none"
                        autoComplete="email"
                        textContentType="emailAddress"
                        returnKeyType="send"
                        editable={!loading}
                        onSubmitEditing={onSubmit}
                    />

                    <PrimaryButton
                        title="Send reset link"
                        onPress={onSubmit}
                        loading={loading}
                        style={styles.submit}
                    />

                    <View style={styles.backRow}>
                        <Text style={styles.backText}>Remembered it? </Text>
                        <TouchableOpacity onPress={goBack} disabled={loading} hitSlop={8}>
                            <Text style={styles.backLink}>Log in</Text>
                        </TouchableOpacity>
                    </View>
                </>
            )}
        </AuthLayout>
    );
};

export default ForgotPassword;
