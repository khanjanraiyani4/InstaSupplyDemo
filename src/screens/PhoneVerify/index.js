import React, { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import AuthLayout from '../../components/auth/AuthLayout';
import AuthInput from '../../components/auth/AuthInput';
import FormBanner from '../../components/auth/FormBanner';
import PrimaryButton from '../../components/shared/PrimaryButton';
import NavigationService from '../../navigations/navigationService';
import {
    cancelPhoneVerification,
    sendPhoneCodeStart,
    verifyPhoneCodeStart,
} from '../../actions/authAction';
import { Screens } from '../../utils/strings';
import { maskPhone } from '../../utils/phone';
import styles from './style';

const CODE_LENGTH = 6;
const RESEND_AFTER_S = 30;

/**
 * Sign-in step 2: the 6-digit code texted to the account's phone. The app's
 * data stays locked (server-side) until it is verified.
 */
const PhoneVerify = () => {
    const dispatch = useDispatch();
    const step = useSelector(state => state.auth.phoneStep);
    const [code, setCode] = useState('');
    const [fieldError, setFieldError] = useState(null);
    const [now, setNow] = useState(Date.now());

    const sending = !!step?.sending;
    const verifying = !!step?.verifying;
    const secondsLeft = step?.sentAt ? Math.max(0, RESEND_AFTER_S - Math.floor((now - step.sentAt) / 1000)) : 0;

    useEffect(() => {
        NavigationService.setCurrentScreen(Screens.PHONE_VERIFY);
    }, []);

    useEffect(() => {
        if (!secondsLeft) return undefined;
        const t = setInterval(() => setNow(Date.now()), 1000);
        return () => clearInterval(t);
    }, [secondsLeft]);

    // A wrong code clears the field so the next one can be typed straight away.
    useEffect(() => {
        if (step?.error) setCode('');
    }, [step?.error]);

    const onChange = (text) => {
        const digits = text.replace(/\D/g, '').slice(0, CODE_LENGTH);
        setCode(digits);
        setFieldError(null);
        if (digits.length === CODE_LENGTH && !verifying) dispatch(verifyPhoneCodeStart(digits));
    };

    const onVerify = () => {
        if (code.length !== CODE_LENGTH) {
            setFieldError(`Enter the ${CODE_LENGTH}-digit code.`);
            return;
        }
        dispatch(verifyPhoneCodeStart(code));
    };

    const onResend = () => {
        setNow(Date.now());
        dispatch(sendPhoneCodeStart());
    };

    return (
        <AuthLayout
            eyebrow="Step 2 of 2 · Phone check"
            title="Enter the code."
            subtitle={
                step?.sentAt
                    ? `We texted a ${CODE_LENGTH}-digit code to ${maskPhone(step?.phone)}.`
                    : `Sending a ${CODE_LENGTH}-digit code to ${maskPhone(step?.phone)}…`
            }
        >
            <FormBanner error={step?.error} />

            <AuthInput
                label="Verification code"
                value={code}
                onChangeText={onChange}
                error={fieldError}
                placeholder="123456"
                keyboardType="number-pad"
                maxLength={CODE_LENGTH}
                textContentType="oneTimeCode"
                autoComplete="sms-otp"
                autoFocus
                returnKeyType="done"
                editable={!verifying}
                onSubmitEditing={onVerify}
                style={styles.codeInput}
            />

            <PrimaryButton title="Verify and continue" onPress={onVerify} loading={verifying} />

            <View style={styles.row}>
                <Text style={styles.muted}>Didn't get it?</Text>
                <TouchableOpacity
                    onPress={onResend}
                    disabled={sending || verifying || secondsLeft > 0}
                    hitSlop={8}
                    accessibilityRole="button"
                >
                    <Text style={[styles.link, (sending || secondsLeft > 0) && styles.linkDisabled]}>
                        {sending ? 'Sending…' : secondsLeft > 0 ? `Send again in ${secondsLeft}s` : 'Send a new code'}
                    </Text>
                </TouchableOpacity>
            </View>

            <TouchableOpacity
                style={styles.switch}
                onPress={() => dispatch(cancelPhoneVerification())}
                disabled={verifying}
                hitSlop={8}
                accessibilityRole="button"
            >
                <Text style={styles.link}>Use a different account</Text>
            </TouchableOpacity>
        </AuthLayout>
    );
};

export default PhoneVerify;
