import { runSaga, stdChannel } from 'redux-saga';

jest.mock('../src/notifications/push', () => ({
    isPushAvailable: jest.fn(() => true),
    createChannels: jest.fn(async () => {}),
    requestPushPermission: jest.fn(async () => true),
    getPushToken: jest.fn(async () => 'fcm-token-123456789012345'),
    deletePushToken: jest.fn(async () => {}),
    getInitialOpen: jest.fn(async () => null),
    displayForegroundMessage: jest.fn(async () => {}),
    onPushTokenRefresh: jest.fn(() => () => {}),
    onForegroundMessage: jest.fn(() => () => {}),
    onNotificationOpen: jest.fn(() => () => {}),
}));
jest.mock('../src/api/pushApi', () => ({
    pushApi: { registerPushTokenApi: jest.fn(async () => {}), unregisterPushTokenApi: jest.fn(async () => {}) },
}));

const push = require('../src/notifications/push');
const { pushApi } = require('../src/api/pushApi');
const pushSaga = require('../src/saga/pushSaga');
const TYPES = require('../src/actions/types');
const notificationReducer = require('../src/reducers/notificationReducer').default;

const flush = () => new Promise(r => setTimeout(r, 0));

// Runs pushSaga against a real channel so dispatched actions reach take().
const start = () => {
    const dispatched = [];
    const channel = stdChannel();
    const dispatch = a => {
        dispatched.push(a);
        channel.put(a);
    };
    const task = runSaga({ channel, dispatch, getState: () => ({}) }, pushSaga.default);
    return { dispatched, task, dispatch };
};

describe('push notifications (saga)', () => {
    beforeEach(() => jest.clearAllMocks());

    it('registers this device after sign-in', async () => {
        const { dispatch, task } = start();
        dispatch({ type: TYPES.PUSH_REGISTER });
        await flush();
        expect(push.createChannels).toHaveBeenCalled();
        expect(pushApi.registerPushTokenApi).toHaveBeenCalledWith({
            token: 'fcm-token-123456789012345',
            platform: expect.any(String),
        });
        task.cancel();
    });

    it('opens the notification that launched the app from closed', async () => {
        push.getInitialOpen.mockResolvedValueOnce({ kind: 'order_delivered', role: 'customer', order_id: 'o1' });
        const { dispatch, dispatched, task } = start();
        dispatch({ type: TYPES.PUSH_REGISTER });
        await flush();
        expect(dispatched).toContainEqual({
            type: TYPES.NOTIFICATION_OPENED,
            data: { kind: 'order_delivered', role: 'customer', order_id: 'o1' },
        });
        task.cancel();
    });

    it('shows foreground messages and opens taps while running', async () => {
        let foreground;
        let open;
        push.onForegroundMessage.mockImplementation(cb => {
            foreground = cb;
            return () => {};
        });
        push.onNotificationOpen.mockImplementation(cb => {
            open = cb;
            return () => {};
        });
        const { dispatch, dispatched, task } = start();
        dispatch({ type: TYPES.PUSH_REGISTER });
        await flush();

        const message = { notification: { title: 'Driver assigned' }, data: { role: 'customer', order_id: 'o2' } };
        foreground(message);
        await flush();
        expect(push.displayForegroundMessage).toHaveBeenCalledWith(message);
        expect(dispatched.map(a => a.type)).toContain(TYPES.GET_ORDERS_START);

        open({ kind: 'delivery_assigned', role: 'driver', delivery_id: 'd1' });
        await flush();
        expect(dispatched).toContainEqual({
            type: TYPES.NOTIFICATION_OPENED,
            data: { kind: 'delivery_assigned', role: 'driver', delivery_id: 'd1' },
        });
        task.cancel();
    });

    it('unregisters the token at logout', async () => {
        const { dispatch, task } = start();
        dispatch({ type: TYPES.PUSH_REGISTER });
        await flush();
        await runSaga({ dispatch: () => {}, getState: () => ({}) }, pushSaga.unregisterPush).toPromise();
        expect(pushApi.unregisterPushTokenApi).toHaveBeenCalledWith('fcm-token-123456789012345');
        expect(push.deletePushToken).toHaveBeenCalled();
        task.cancel();
    });

    it('reducer keeps a tapped notification until handled', () => {
        const opened = notificationReducer(undefined, { type: TYPES.NOTIFICATION_OPENED, data: { order_id: 'o1' } });
        expect(opened.pendingOpen).toEqual({ order_id: 'o1' });
        expect(notificationReducer(opened, { type: TYPES.NOTIFICATION_HANDLED }).pendingOpen).toBeNull();
    });
});
