const { createRetryingFetch, isRetryableRequest } = require('../src/api/retryingFetch');

const BASE = 'https://example.supabase.co';
const lost = () => new TypeError('Network request failed');
const ok = { ok: true, status: 200 };

describe('isRetryableRequest', () => {
    it('allows reads and login/refresh, blocks other writes', () => {
        expect(isRetryableRequest(`${BASE}/rest/v1/orders?select=*`)).toBe(true);
        expect(isRetryableRequest(`${BASE}/rest/v1/orders`, { method: 'HEAD' })).toBe(true);
        expect(isRetryableRequest(`${BASE}/auth/v1/token?grant_type=password`, { method: 'POST' })).toBe(true);
        expect(isRetryableRequest(`${BASE}/auth/v1/token?grant_type=refresh_token`, { method: 'post' })).toBe(true);

        expect(isRetryableRequest(`${BASE}/rest/v1/rpc/place_order`, { method: 'POST' })).toBe(false);
        expect(isRetryableRequest(`${BASE}/rest/v1/orders`, { method: 'PATCH' })).toBe(false);
        expect(isRetryableRequest(`${BASE}/auth/v1/signup`, { method: 'POST' })).toBe(false);
        expect(isRetryableRequest(`${BASE}/auth/v1/otp`, { method: 'POST' })).toBe(false);
    });
});

describe('createRetryingFetch', () => {
    it('retries a dropped login once and returns the second response', async () => {
        const base = jest.fn().mockRejectedValueOnce(lost()).mockResolvedValueOnce(ok);
        const f = createRetryingFetch(base, 0);
        await expect(f(`${BASE}/auth/v1/token?grant_type=password`, { method: 'POST', body: '{}' })).resolves.toBe(ok);
        expect(base).toHaveBeenCalledTimes(2);
    });

    it('gives up after one retry', async () => {
        const base = jest.fn().mockRejectedValue(lost());
        const f = createRetryingFetch(base, 0);
        await expect(f(`${BASE}/rest/v1/orders`)).rejects.toThrow('Network request failed');
        expect(base).toHaveBeenCalledTimes(2);
    });

    it('never retries an order-changing POST', async () => {
        const base = jest.fn().mockRejectedValue(lost());
        const f = createRetryingFetch(base, 0);
        await expect(f(`${BASE}/rest/v1/rpc/cancel_order`, { method: 'POST' })).rejects.toThrow();
        expect(base).toHaveBeenCalledTimes(1);
    });

    it('does not retry aborted requests or non-network errors', async () => {
        const controller = new AbortController();
        controller.abort();
        const base = jest.fn().mockRejectedValue(lost());
        const f = createRetryingFetch(base, 0);
        await expect(f(`${BASE}/rest/v1/orders`, { signal: controller.signal })).rejects.toThrow();
        expect(base).toHaveBeenCalledTimes(1);

        const base2 = jest.fn().mockRejectedValue(new Error('boom'));
        await expect(createRetryingFetch(base2, 0)(`${BASE}/rest/v1/orders`)).rejects.toThrow('boom');
        expect(base2).toHaveBeenCalledTimes(1);
    });
});
