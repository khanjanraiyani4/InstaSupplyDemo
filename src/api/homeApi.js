import { get, post } from './index';

const demoApi = async (data) => {
    return post('/app/demo', data, true);
};

const getProductsApi = async () => {
    return get('/products', {}, true);
};

export const homeApi = {
    demoApi,
    getProductsApi,
};
