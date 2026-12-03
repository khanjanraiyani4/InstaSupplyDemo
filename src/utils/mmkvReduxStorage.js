import storage from './global';

/**
 * redux-persist storage adapter for MMKV
 * redux-persist expects Promise-based APIs
 */
const mmkvReduxStorage = {
  setItem: (key, value) => {
    storage.set(key, value);
    return Promise.resolve(true);
  },

  getItem: (key) => {
    const value = storage.getString(key);
    return Promise.resolve(value ?? null);
  },

  removeItem: key => {
    storage.remove(key);
    return Promise.resolve();
  },
};

export default mmkvReduxStorage;
