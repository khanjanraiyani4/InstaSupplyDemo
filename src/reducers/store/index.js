import { applyMiddleware, compose, createStore } from 'redux';
import { persistReducer, persistStore } from 'redux-persist';
import createSagaMiddleware from 'redux-saga';

import rootReducer from '../index';
import rootSaga from '../../saga';
import mmkvReduxStorage from '../../utils/mmkvReduxStorage';

const sagaMiddleware = createSagaMiddleware();

const middleware = [sagaMiddleware];
const enhancers = [applyMiddleware(...middleware)];

// Add reducer keys here to persist them across app launches.
// `cart` is kept so items survive an app restart (it is reset on logout).
// `auth` is deliberately NOT persisted: the Supabase client persists the session
// itself (MMKV) and the profile is re-fetched when the session is restored.
const persistConfig = {
    key: 'instaSupply',
    storage: mmkvReduxStorage,
    whitelist: ['cart', 'driverSettings'],
};

const persistedReducer = persistReducer(persistConfig, rootReducer);

// @ts-ignore
export const store = createStore(persistedReducer, compose(...enhancers));

export const persistor = persistStore(store);

sagaMiddleware.run(rootSaga);
