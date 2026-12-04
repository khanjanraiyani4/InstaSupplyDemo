import { post } from './index';
import { supabase } from './supabase';

const demoApi = async (data) => {
    return post('/app/demo', data, true);
};

// GET products from the `products` Edge Function (supabase/functions/products).
// supabase-js attaches the signed-in user's token, so RLS applies server-side.
// Optional filters: { category, search, limit, offset }.
const getProductsApi = async ({ category, search, limit = 100, offset = 0 } = {}) => {
    const query = [`limit=${limit}`, `offset=${offset}`];
    if (category) query.push(`category=${encodeURIComponent(category)}`);
    if (search) query.push(`search=${encodeURIComponent(search)}`);

    const { data, error } = await supabase.functions.invoke(`products?${query.join('&')}`, {
        method: 'GET',
    });
    if (error) throw error;
    return data?.products ?? [];
};

export const homeApi = {
    demoApi,
    getProductsApi,
};
