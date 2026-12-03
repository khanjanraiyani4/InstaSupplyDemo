import React, { useEffect } from 'react';
import { Text, TouchableOpacity, View } from 'react-native';

import NavigationService from '../../navigations/navigationService';
import { Screens } from '../../utils/strings';
import styles from './style';

const Details = ({ componentId, message }) => {
    useEffect(() => {
        NavigationService.setCurrentScreen(Screens.DETAILS);
    }, []);

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Details</Text>
            <Text style={styles.subtitle}>Dummy screen</Text>
            {!!message && <Text style={styles.message}>passProps: {message}</Text>}

            <TouchableOpacity style={styles.button} onPress={() => NavigationService.pop(componentId)}>
                <Text style={styles.buttonText}>Go back</Text>
            </TouchableOpacity>
        </View>
    );
};

export default Details;
