import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    RefreshControl,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useDispatch, useSelector } from 'react-redux';

import ProductCard from '../../components/home/ProductCard';
import BrandLogo from '../../components/shared/BrandLogo';
import EmptyState from '../../components/shared/EmptyState';
import { CheckCircleIcon, SearchIcon } from '../../components/shared/Icons';
import { getProductsStart } from '../../actions/homeAction';
import { addToCart, decrementCartItem, incrementCartItem } from '../../actions/cartAction';
import { Colors } from '../../utils/colors';
import styles from './style';

const ALL = 'All';

const Home = () => {
    const dispatch = useDispatch();
    const { products, productsLoading, productsError } = useSelector(state => state.home);
    const cartItems = useSelector(state => state.cart.items);
    const firstName = useSelector(state => state.auth.profile?.full_name?.split(' ')[0]);

    const [query, setQuery] = useState('');
    const [category, setCategory] = useState(ALL);

    useEffect(() => {
        dispatch(getProductsStart());
    }, [dispatch]);

    const onRefresh = useCallback(() => dispatch(getProductsStart()), [dispatch]);

    const quantities = useMemo(() => {
        const map = {};
        cartItems.forEach(i => {
            map[i.productId] = i.quantity;
        });
        return map;
    }, [cartItems]);

    const categories = useMemo(() => {
        const set = new Set((products ?? []).map(p => p.category).filter(Boolean));
        return [ALL, ...Array.from(set)];
    }, [products]);

    const visible = useMemo(() => {
        const q = query.trim().toLowerCase();
        return (products ?? []).filter(
            p =>
                (category === ALL || p.category === category) &&
                (!q || p.name.toLowerCase().includes(q) || (p.category ?? '').toLowerCase().includes(q)),
        );
    }, [products, query, category]);

    const renderItem = useCallback(
        ({ item }) => (
            <View style={styles.cell}>
                <ProductCard
                    product={item}
                    quantity={quantities[item.id] ?? 0}
                    onAdd={() => dispatch(addToCart(item))}
                    onIncrement={() => dispatch(incrementCartItem(item.id))}
                    onDecrement={() => dispatch(decrementCartItem(item.id))}
                />
            </View>
        ),
        [dispatch, quantities],
    );

    const header = (
        <View>
            <View style={styles.topRow}>
                <BrandLogo size={22} />
            </View>

            <View style={styles.hero}>
                <Text style={styles.eyebrow}>
                    {firstName ? `Hi ${firstName} · ` : ''}Delivering across the GTA
                </Text>
                <Text style={styles.title}>Order building supplies on your jobsite.</Text>
                <View style={styles.trust}>
                    <CheckCircleIcon size={16} />
                    <Text style={styles.trustText}>
                        <Text style={styles.trustBold}>$0 delivery fee</Text> · first order
                    </Text>
                </View>
            </View>

            <View style={styles.searchbar}>
                <SearchIcon />
                <TextInput
                    style={styles.searchInput}
                    value={query}
                    onChangeText={setQuery}
                    placeholder="Search lumber, drywall, cement…"
                    placeholderTextColor={Colors.placeholder}
                    selectionColor={Colors.ink}
                    returnKeyType="search"
                    autoCorrect={false}
                    clearButtonMode="while-editing"
                />
            </View>

            <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.chips}
            >
                {categories.map(c => {
                    const on = c === category;
                    return (
                        <TouchableOpacity
                            key={c}
                            style={[styles.chip, on && styles.chipActive]}
                            onPress={() => setCategory(c)}
                            accessibilityRole="button"
                            accessibilityState={{ selected: on }}
                        >
                            <Text style={[styles.chipText, on && styles.chipTextActive]}>{c}</Text>
                        </TouchableOpacity>
                    );
                })}
            </ScrollView>

            <Text style={styles.sectionTitle}>
                {category === ALL ? 'Popular materials' : category}
            </Text>
        </View>
    );

    let empty = null;
    if (productsLoading && !products?.length) {
        empty = <ActivityIndicator style={styles.loader} color={Colors.ink} />;
    } else if (productsError) {
        empty = (
            <EmptyState
                title="Couldn't load products"
                text="Check your connection and try again."
                actionTitle="Try again"
                onAction={onRefresh}
            />
        );
    } else {
        empty = (
            <EmptyState
                title={query || category !== ALL ? 'No matches' : 'No products yet'}
                text={
                    query || category !== ALL
                        ? 'Try a different search or category.'
                        : 'Suppliers are adding their catalogues. Check back soon.'
                }
            />
        );
    }

    return (
        <FlatList
            data={visible}
            keyExtractor={item => item.id}
            renderItem={renderItem}
            numColumns={2}
            columnWrapperStyle={styles.row}
            ListHeaderComponent={header}
            ListEmptyComponent={empty}
            contentContainerStyle={styles.list}
            keyboardShouldPersistTaps="handled"
            keyboardDismissMode="on-drag"
            showsVerticalScrollIndicator={false}
            refreshControl={
                <RefreshControl
                    refreshing={productsLoading && !!products?.length}
                    onRefresh={onRefresh}
                    tintColor={Colors.ink}
                />
            }
        />
    );
};

export default Home;
