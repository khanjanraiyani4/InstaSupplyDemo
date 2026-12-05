import { runSaga, stdChannel } from 'redux-saga';

jest.mock('../src/api/supabase', () => ({
    supabase: { auth: { onAuthStateChange: () => ({ data: { subscription: { unsubscribe() {} } } }) } },
    phoneOtpClient: {},
}));
jest.mock('../src/api/authApi', () => ({
    PROFILE_NOT_FOUND: 'PROFILE_NOT_FOUND',
    PHONE_NOT_SET: 'PHONE_NOT_SET',
    PHONE_VERIFICATION_FAILED: 'PHONE_VERIFICATION_FAILED',
    EMAIL_ALREADY_REGISTERED: 'EMAIL_ALREADY_REGISTERED',
    authApi: {
        signInApi: jest.fn(),
        signUpApi: jest.fn(),
        signOutApi: jest.fn(async () => {}),
        getSessionApi: jest.fn(),
        getProfileApi: jest.fn(),
        sendPhoneCodeApi: jest.fn(async () => {}),
        verifyPhoneCodeApi: jest.fn(),
    },
}));
jest.mock('../src/navigations/navigationService', () => ({
    __esModule: true,
    default: {
        startAuthFlow: jest.fn(),
        startMainFlow: jest.fn(),
        startPhoneVerification: jest.fn(),
    },
}));
jest.mock('../src/saga/pushSaga', () => ({ unregisterPush: function* () {} }));
jest.mock('../src/api/driverApi', () => ({ driverApi: {} }));

const { authApi } = require('../src/api/authApi');
const NavigationService = require('../src/navigations/navigationService').default;
const authSaga = require('../src/saga/authSaga').default;
const authReducer = require('../src/reducers/authReducer').default;
const TYPES = require('../src/actions/types');
const { decodeJwt, needsPhoneVerification } = require('../src/utils/jwt');
const { maskPhone } = require('../src/utils/phone');

const b64 = (o) => global.btoa(JSON.stringify(o)).replace(/[=]+$/, '').replace(/\+/g, '-').replace(/\//g, '_');
const jwt = (claims) => `${b64({ alg: 'HS256' })}.${b64(claims)}.sig`;
const unverified = { access_token: jwt({ role: 'anon', session_id: 's-pass', phone_verification: 'required' }) };
const verified = (user) => ({ access_token: jwt({ role: 'authenticated', session_id: 's-pass' }), user });

const USER = { id: 'u1', email: 'a@x.ca', phone: '14165550101' };
const PROFILE = { id: 'u1', role: 'customer' };
const flush = () => new Promise(r => setTimeout(r, 0));

const start = () => {
    let state = { auth: authReducer(undefined, { type: '@@init' }), driver: {} };
    const dispatched = [];
    const channel = stdChannel();
    const dispatch = (a) => {
        dispatched.push(a);
        state = { ...state, auth: authReducer(state.auth, a) };
        channel.put(a);
    };
    const task = runSaga({ channel, dispatch, getState: () => state }, authSaga);
    return { dispatch, dispatched, task, getState: () => state };
};

describe('JWT helpers', () => {
    it('reads claims and tells whether the phone step is pending', () => {
        expect(decodeJwt(jwt({ role: 'anon' }))).toEqual({ role: 'anon' });
        expect(decodeJwt('garbage')).toBeNull();
        expect(needsPhoneVerification(unverified)).toBe(true);
        expect(needsPhoneVerification(verified(USER))).toBe(false);
        expect(needsPhoneVerification(null)).toBe(false);
    });

    it('masks the phone number on the code screen', () => {
        expect(maskPhone('+14165550101')).toBe('+1 ••••• •0101');
        expect(maskPhone('+919876543210')).toBe('+91 ••••• •3210');
    });
});

describe('sign-in with phone code (saga)', () => {
    beforeEach(() => {
        jest.clearAllMocks();
        authApi.getProfileApi.mockResolvedValue(PROFILE);
    });

    it('asks for the phone code after a correct password, and texts it', async () => {
        authApi.signInApi.mockResolvedValue({ user: USER, session: unverified });
        const { dispatch, getState, task } = start();
        dispatch({ type: TYPES.GET_LOGIN_START, data: { email: 'a@x.ca', password: 'pw' } });
        await flush();

        expect(NavigationService.startPhoneVerification).toHaveBeenCalled();
        expect(NavigationService.startMainFlow).not.toHaveBeenCalled();
        expect(authApi.getProfileApi).not.toHaveBeenCalled(); // data is locked until the code
        expect(authApi.sendPhoneCodeApi).toHaveBeenCalledWith('+14165550101');
        expect(getState().auth.phoneStep).toMatchObject({ phone: '+14165550101', sending: false });
        expect(getState().auth.isAuthenticated).toBe(false);
        task.cancel();
    });

    it('opens the app once the code is verified', async () => {
        authApi.signInApi.mockResolvedValue({ user: USER, session: unverified });
        authApi.verifyPhoneCodeApi.mockResolvedValue(verified(USER));
        const { dispatch, getState, task } = start();
        dispatch({ type: TYPES.GET_LOGIN_START, data: {} });
        await flush();
        dispatch({ type: TYPES.VERIFY_PHONE_CODE_START, data: '123456' });
        await flush();

        expect(authApi.verifyPhoneCodeApi).toHaveBeenCalledWith({ phone: '+14165550101', code: '123456' });
        expect(NavigationService.startMainFlow).toHaveBeenCalledWith('customer');
        expect(getState().auth).toMatchObject({ isAuthenticated: true, phoneStep: null, profile: PROFILE });
        task.cancel();
    });

    it('stays on the code screen with an error for a wrong code', async () => {
        authApi.signInApi.mockResolvedValue({ user: USER, session: unverified });
        authApi.verifyPhoneCodeApi.mockRejectedValue(new Error('PHONE_VERIFICATION_FAILED'));
        const { dispatch, getState, task } = start();
        dispatch({ type: TYPES.GET_LOGIN_START, data: {} });
        await flush();
        dispatch({ type: TYPES.VERIFY_PHONE_CODE_START, data: '000000' });
        await flush();

        expect(NavigationService.startMainFlow).not.toHaveBeenCalled();
        expect(getState().auth.isAuthenticated).toBe(false);
        expect(getState().auth.phoneStep.error).toMatch(/confirm the code/);
        task.cancel();
    });

    it('signs out when the account has no phone for the code', async () => {
        authApi.signInApi.mockResolvedValue({ user: { ...USER, phone: '' }, session: unverified });
        const { dispatch, getState, task } = start();
        dispatch({ type: TYPES.GET_LOGIN_START, data: {} });
        await flush();

        expect(authApi.signOutApi).toHaveBeenCalled();
        expect(NavigationService.startPhoneVerification).not.toHaveBeenCalled();
        expect(getState().auth.error).toMatch(/no verified phone/);
        task.cancel();
    });

    it('"Use a different account" signs out and returns to Login', async () => {
        authApi.signInApi.mockResolvedValue({ user: USER, session: unverified });
        const { dispatch, getState, task } = start();
        dispatch({ type: TYPES.GET_LOGIN_START, data: {} });
        await flush();
        dispatch({ type: TYPES.CANCEL_PHONE_VERIFICATION });
        await flush();

        expect(authApi.signOutApi).toHaveBeenCalled();
        expect(NavigationService.startAuthFlow).toHaveBeenCalled();
        expect(getState().auth.phoneStep).toBeNull();
        task.cancel();
    });

    it('at launch, a session stuck before the code is signed out', async () => {
        authApi.getSessionApi.mockResolvedValue({ ...unverified, user: USER });
        const { dispatch, task } = start();
        dispatch({ type: TYPES.RESTORE_SESSION_START });
        await flush();

        expect(authApi.signOutApi).toHaveBeenCalled();
        expect(NavigationService.startAuthFlow).toHaveBeenCalled();
        expect(NavigationService.startMainFlow).not.toHaveBeenCalled();
        task.cancel();
    });

    it('a verified session at launch opens the app directly', async () => {
        authApi.getSessionApi.mockResolvedValue(verified(USER));
        const { dispatch, task } = start();
        dispatch({ type: TYPES.RESTORE_SESSION_START });
        await flush();

        expect(authApi.signOutApi).not.toHaveBeenCalled();
        expect(NavigationService.startMainFlow).toHaveBeenCalledWith('customer');
        task.cancel();
    });
});
