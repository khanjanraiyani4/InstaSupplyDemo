// RFC 4122 v4-style id. Used as an idempotency key, not for security, so
// Math.random is sufficient (Hermes has no crypto.randomUUID).
/* eslint-disable no-bitwise -- hex digit / variant bit math */
export const uuidv4 = () =>
    'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = (Math.random() * 16) | 0;
        const v = c === 'x' ? r : (r & 0x3) | 0x8;
        return v.toString(16);
    });
/* eslint-enable no-bitwise */
