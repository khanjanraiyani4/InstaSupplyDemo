import { post } from './index';
import { supabase } from './supabase';

const demoApi = async (data) => {
    return post('/app/demo', data, true);
};

// Available products (RLS only returns is_available = true).
const getProductsApi = async () => {
    const { data, error } = await supabase
        .from('products')
        .select('id, name, price, category, unit')
        .eq('is_available', true)
        .order('category', { ascending: true, nullsFirst: false })
        .order('name', { ascending: true });
    if (error) throw error;
    return data ?? [];
};

export const homeApi = {
    demoApi,
    getProductsApi,
};
