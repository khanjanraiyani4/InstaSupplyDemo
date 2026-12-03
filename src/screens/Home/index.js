import React, { useEffect } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import NavigationService from '../../navigations/navigationService';
import { getProductsStart } from '../../actions/homeAction';
import { Screens } from '../../utils/strings';
import styles from './style';

const Home = ({ componentId }) => {
    const dispatch = useDispatch();
    const { products, productsLoading, productsError } = useSelector(state => state.home);

    useEffect(() => {
        NavigationService.setCurrentScreen(Screens.HOME);
    }, []);

    // Dispatches the START action → homeSaga calls the API → SUCCESS/FAIL updates the reducer.
    const onLoadProducts = () => dispatch(getProductsStart());

    const onOpenDetails = () => {
        NavigationService.navigationPush(
            componentId,
            Screens.DETAILS,
            { message: 'Hello from Home' },
            { topBar: { title: { text: 'Details' } } },
        );
    };

    return (
        <View style={styles.container}>
            <Text style={styles.title}>Home</Text>
            <Text style={styles.subtitle}>Dummy screen</Text>

            <TouchableOpacity style={styles.button} onPress={onLoadProducts}>
                <Text style={styles.buttonText}>Load products (Saga demo)</Text>
            </TouchableOpacity>

            {productsLoading && <ActivityIndicator style={styles.status} />}
            {!productsLoading && productsError && (
                <Text style={styles.status}>Request failed (expected until BASE_URL is set)</Text>
            )}
            {!productsLoading && !productsError && Array.isArray(products) && products.length > 0 && (
                <Text style={styles.status}>{products.length} products loaded</Text>
            )}

            <TouchableOpacity style={[styles.button, styles.secondary]} onPress={onOpenDetails}>
                <Text style={styles.buttonText}>Go to Details</Text>
            </TouchableOpacity>
        </View>
    );
};

export default Home;
