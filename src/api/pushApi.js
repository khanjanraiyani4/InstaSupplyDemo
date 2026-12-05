import { supabase } from './supabase';

/** Registers this device's FCM token for the signed-in user. */
const registerPushTokenApi = async ({ token, platform }) => {
    const { error } = await supabase.rpc('register_push_token', { p_token: token, p_platform: platform });
    if (error) throw error;
};

/** This device stops receiving the user's notifications (logout). */
const unregisterPushTokenApi = async (token) => {
    const { error } = await supabase.rpc('unregister_push_token', { p_token: token });
    if (error) throw error;
};

export const pushApi = {
    registerPushTokenApi,
    unregisterPushTokenApi,
};
