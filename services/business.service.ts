import { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';

type Business = Database['public']['Tables']['businesses']['Row'];
type Service = Database['public']['Tables']['services']['Row'];

export const businessService = {
    /**
     * Get business profile for current owner
     */
    getBusinessByOwner: async (ownerId: string) => {
        const { data, error } = await supabase
            .from('businesses')
            .select('*, categories(*)')
            .eq('owner_id', ownerId)
            .single();

        if (error && error.code !== 'PGRST116') throw error;
        return data;
    },

    /**
     * Create or update business profile
     */
    upsertBusiness: async (businessData: any) => {
        const { data, error } = await supabase
            .from('businesses')
            .upsert(businessData)
            .select()
            .single();

        if (error) throw error;
        return data;
    },

    /**
     * Get services for a business
     */
    getServices: async (businessId: string) => {
        const { data, error } = await supabase
            .from('services')
            .select('*')
            .eq('business_id', businessId)
            .order('created_at', { ascending: false });

        if (error) throw error;
        return data;
    },

    /**
     * Add a new service
     */
    addService: async (serviceData: Omit<Service, 'id' | 'created_at'>) => {
        const { data, error } = await supabase
            .from('services')
            .insert(serviceData)
            .select()
            .single();

        if (error) throw error;
        return data;
    },

    /**
     * Get bookings for a business
     */
    getBookings: async (businessId: string) => {
        const { data, error } = await supabase
            .from('bookings')
            .select('*, profiles(*), services(*)')
            .eq('business_id', businessId)
            .order('scheduled_at', { ascending: true });

        if (error) throw error;
        return data;
    },

    /**
     * Update booking status
     */
    updateBookingStatus: async (bookingId: string, status: string) => {
        const { data, error } = await supabase
            .from('bookings')
            .update({ status })
            .eq('id', bookingId)
            .select()
            .single();

        if (error) throw error;
        return data;
    }
};
