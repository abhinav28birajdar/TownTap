import { useAuth } from '@/contexts/auth-context';
import { supabase } from '@/lib/supabase';
import { useEffect, useState } from 'react';

const MOCK_STATS = {
    todayBookings: 3,
    pendingBookings: 1,
    totalRevenue: 450,
    avgRating: 4.8,
    totalReviews: 24
};

const MOCK_RECENT_BOOKINGS = [
    {
        id: 'bk1',
        scheduled_at: new Date().toISOString(),
        status: 'pending',
        profiles: { full_name: 'John Doe' },
        services: { name: 'Full House Cleaning' }
    },
    {
        id: 'bk2',
        scheduled_at: new Date(Date.now() + 3600000).toISOString(),
        status: 'confirmed',
        profiles: { full_name: 'Jane Smith' },
        services: { name: 'Kitchen Deep Clean' }
    }
];

export const useBusinessData = () => {
    const { user, isDemo } = useAuth();
    const [loading, setLoading] = useState(true);
    const [stats, setStats] = useState(MOCK_STATS);
    const [recentBookings, setRecentBookings] = useState<any[]>([]);
    const [business, setBusiness] = useState<any>(null);

    const fetchDashboardData = async () => {
        if (!user && !isDemo) return;

        if (isDemo) {
            setStats(MOCK_STATS);
            setRecentBookings(MOCK_RECENT_BOOKINGS);
            setBusiness({ name: 'Demo Business', rating: 4.8 });
            setLoading(false);
            return;
        }

        try {
            setLoading(true);

            const { data: bizData, error: bizError } = await supabase
                .from('businesses')
                .select('*')
                .eq('owner_id', user!.id)
                .single();

            if (bizError && bizError.code !== 'PGRST116') throw bizError;
            setBusiness(bizData);

            if (bizData) {
                const today = new Date();
                today.setHours(0, 0, 0, 0);

                const { data: bookings, error: bookingsError } = await supabase
                    .from('bookings')
                    .select('*, profiles(full_name), services(name)')
                    .eq('business_id', bizData.id)
                    .order('scheduled_at', { ascending: false })
                    .limit(5);

                if (bookingsError) throw bookingsError;
                setRecentBookings(bookings || []);

                setStats({
                    todayBookings: (bookings || []).filter(b => new Date(b.scheduled_at) >= today).length,
                    pendingBookings: (bookings || []).filter(b => b.status === 'pending').length,
                    totalRevenue: bizData.total_revenue || 0,
                    avgRating: bizData.rating || 0,
                    totalReviews: bizData.total_reviews || 0
                });
            } else {
                // No business found, use mock for preview or return empty
                setRecentBookings([]);
            }

        } catch (error: any) {
            console.warn('⚠️ Business fetch failed:', error.message);
            if (error.message?.includes('Network request failed')) {
                setStats(MOCK_STATS);
                setRecentBookings(MOCK_RECENT_BOOKINGS);
            }
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchDashboardData();
    }, [user, isDemo]);

    return {
        business,
        stats,
        recentBookings,
        loading,
        refresh: fetchDashboardData
    };
};
