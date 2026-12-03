import { createMMKV } from 'react-native-mmkv';

/**
 * Create MMKV instance
 */
const storage = createMMKV({
    id: 'app-storage',
});

/**
 * Set data in MMKV
 */
export const setStorageData = (key, value) => {
    try {
        const jsonString = JSON.stringify(value);
        storage.set(key, jsonString);
    } catch (err) {
        console.log('\n----- err occurred while setting data -----', err);
    }
};

/**
 * Get data from MMKV
 */
export const getStorageData = (key) => {
    try {
        const jsonString = storage.getString(key);

        if (jsonString !== undefined) {
            return JSON.parse(jsonString);
        }
        return null;
    } catch (err) {
        console.log('\n----- err occurred while getting data -----', err);
        return null;
    }
};

/**
 * Clear all MMKV storage
 */
export const clearStorage = () => {
    try {
        storage.clearAll();
    } catch (err) {
        console.log('\n----- err occurred while clearing storage -----', err);
    }
};

export default storage;
