import React from 'react';
import { Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useDispatch, useSelector } from 'react-redux';

import BrandLogo from '../../components/shared/BrandLogo';
import PrimaryButton from '../../components/shared/PrimaryButton';
import { logoutStart } from '../../actions/authAction';
import styles from './style';

// Placeholder for approved drivers until the driver app is built.
const DriverHome = () => {
    const dispatch = useDispatch();
    const name = useSelector(state => state.auth.profile?.full_name);

    return (
        <SafeAreaView style={styles.safeArea}>
            <View style={styles.content}>
                <BrandLogo size={22} />
                <View style={styles.hero}>
                    <Text style={styles.eyebrow}>For drivers</Text>
                    <Text style={styles.title}>Deliver materials across your city.</Text>
                    <Text style={styles.subtitle}>
                        {name ? `Welcome, ${name}. ` : ''}Your driver account is approved. The driver
                        dashboard is coming next.
                    </Text>
                </View>
                <PrimaryButton title="Log out" variant="ghost" onPress={() => dispatch(logoutStart())} />
            </View>
        </SafeAreaView>
    );
};

export default DriverHome;
