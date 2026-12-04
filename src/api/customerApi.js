import { supabase } from './supabase';

const toLocation = (row) =>
    row && typeof row.latitude === 'number' && typeof row.longitude === 'number'
        ? { address: row.address || null, latitude: row.latitude, longitude: row.longitude }
        : null;

/** The customer's saved delivery location (RLS: own row only), or null. */
const getSavedLocationApi = async () => {
    const { data, error } = await supabase
        .from('user_addresses')
        .select('address_line, latitude, longitude')
        .eq('is_default', true)
        .maybeSingle();
    if (error) throw error;
    return data ? toLocation({ address: data.address_line, latitude: data.latitude, longitude: data.longitude }) : null;
};

/**
 * Saves the customer's GPS position with their delivery address
 * (`save_customer_location`, validated on the server). The stored address
 * text is kept when none is sent.
 */
const saveLocationApi = async ({ latitude, longitude, address = null }) => {
    const { data, error } = await supabase.rpc('save_customer_location', {
        p_latitude: latitude,
        p_longitude: longitude,
        p_address: address,
    });
    if (error) throw error;
    return toLocation(data);
};

export const customerApi = {
    getSavedLocationApi,
    saveLocationApi,
};
