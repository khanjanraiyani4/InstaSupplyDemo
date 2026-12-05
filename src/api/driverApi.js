import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './supabase';

/**
 * Driver app API. Every write goes through a security-definer RPC that checks
 * the caller is an approved driver and owns the delivery (see migration
 * 20261205120000_driver_app.sql). The app never writes tables directly.
 */

/** { is_online, deliveries: [...] } for the signed-in driver. */
const getDashboardApi = async () => {
    const { data, error } = await supabase.rpc('get_driver_dashboard');
    if (error) throw error;
    return {
        isOnline: !!data?.is_online,
        deliveries: Array.isArray(data?.deliveries) ? data.deliveries : [],
    };
};

const setOnlineApi = async (online) => {
    const { data, error } = await supabase.rpc('set_driver_online', { p_online: online });
    if (error) throw error;
    return !!data;
};

/** status: 'picked_up' | 'delivered' */
const updateDeliveryStatusApi = async ({ deliveryId, status }) => {
    const { error } = await supabase.rpc('update_delivery_status', {
        p_delivery_id: deliveryId,
        p_status: status,
    });
    if (error) throw error;
};

const updateLocationApi = async ({ latitude, longitude }) => {
    const { error } = await supabase.rpc('update_driver_location', {
        p_latitude: latitude,
        p_longitude: longitude,
    });
    if (error) throw error;
};

/**
 * Token for the native background tracker (valid 12 h; replaces any earlier
 * one). → { token, expires_at }
 */
const startLocationSharingApi = async () => {
    const { data, error } = await supabase.rpc('start_location_sharing');
    if (error) throw error;
    return data;
};

/** Revokes the background tracker's token. */
const stopLocationSharingApi = async () => {
    const { error } = await supabase.rpc('stop_location_sharing');
    if (error) throw error;
};

/**
 * Route + ETA from the delivery-route Edge Function (shared with the customer
 * tracking screen). → { configured, target, dropoff, route }
 */
const getRouteApi = async (deliveryId) => {
    const { data, error } = await supabase.functions.invoke('delivery-route', {
        body: { delivery_id: deliveryId },
    });
    if (error) {
        if (error instanceof FunctionsHttpError) {
            try {
                const body = await error.context.json();
                const err = new Error(body?.error?.message || 'Could not load the route.');
                err.code = body?.error?.code;
                throw err;
            } catch (parsed) {
                throw parsed;
            }
        }
        throw error;
    }
    return data;
};

/**
 * Realtime: any change to this driver's deliveries (new assignment, cancelled
 * by an admin, …). RLS limits events to the driver's own rows.
 * Returns an unsubscribe function.
 */
const subscribeToDeliveriesApi = (driverId, onChange) => {
    const channel = supabase
        .channel(`driver-deliveries-${driverId}`)
        .on(
            'postgres_changes',
            { event: '*', schema: 'public', table: 'deliveries', filter: `driver_id=eq.${driverId}` },
            payload => onChange(payload.new ?? payload.old),
        )
        .subscribe();
    return () => {
        supabase.removeChannel(channel);
    };
};

export const driverApi = {
    getDashboardApi,
    setOnlineApi,
    updateDeliveryStatusApi,
    updateLocationApi,
    getRouteApi,
    startLocationSharingApi,
    stopLocationSharingApi,
    subscribeToDeliveriesApi,
};
