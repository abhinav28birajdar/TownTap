import { Database } from '@/lib/database.types';
import { supabase } from '@/lib/supabase';
import { useEffect, useState } from 'react';

type Category = Database['public']['Tables']['categories']['Row'];
type Business = Database['public']['Tables']['businesses']['Row'] & {
    categories?: { name: string; icon: string | null } | null;
};

const MOCK_CATEGORIES: any[] = [
    { id: '1', name: 'Cleaning', slug: 'cleaning', icon: 'sparkles', is_active: true },
    { id: '2', name: 'Plumbing', slug: 'plumbing', icon: 'water', is_active: true },
    { id: '3', name: 'Electrician', slug: 'electrician', icon: 'flash', is_active: true },
    { id: '4', name: 'Beauty', slug: 'beauty', icon: 'flower', is_active: true },
    { id: '5', name: 'Auto', slug: 'auto', icon: 'car', is_active: true },
];

const MOCK_BUSINESSES: any[] = [
    {
        id: 'b1',
        name: 'Sparkle Cleaners',
        description: 'Premium home cleaning services with eco-friendly products.',
        rating: 4.8,
        total_reviews: 124,
        avatar_url: 'https://images.unsplash.com/photo-1581578731548-c64695cc6958?q=80&w=400',
        is_featured: true,
        is_active: true,
        categories: { name: 'Cleaning', icon: 'sparkles' }
    },
    {
        id: 'b2',
        name: 'Elite Barber Shop',
        description: 'Classic cuts and modern styling for professionals.',
        rating: 4.9,
        total_reviews: 89,
        avatar_url: 'https://images.unsplash.com/photo-1503951914875-452162b0f3f1?q=80&w=400',
        is_featured: true,
        is_active: true,
        categories: { name: 'Beauty', icon: 'cut' }
    },
];

export const useHomeData = () => {
    const [categories, setCategories] = useState<Category[]>([]);
    const [featuredBusinesses, setFeaturedBusinesses] = useState<Business[]>([]);
    const [nearbyBusinesses, setNearbyBusinesses] = useState<Business[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    const fetchData = async () => {
        try {
            setLoading(true);
            setError(null);

            // 1. Fetch Categories
            const { data: catData, error: catError } = await supabase
                .from('categories')
                .select('*')
                .eq('is_active', true)
                .limit(8);

            if (catError) throw catError;
            setCategories(catData && catData.length > 0 ? catData : MOCK_CATEGORIES);

            // 2. Fetch Featured Businesses
            const { data: featData, error: featError } = await supabase
                .from('businesses')
                .select('*, categories(name, icon)')
                .eq('is_featured', true)
                .eq('is_active', true)
                .limit(10);

            if (featError) throw featError;
            setFeaturedBusinesses(featData && featData.length > 0 ? featData as any[] : MOCK_BUSINESSES);

            // 3. Fetch Nearby Businesses
            const { data: nearData, error: nearError } = await supabase
                .from('businesses')
                .select('*, categories(name, icon)')
                .eq('is_active', true)
                .order('created_at', { ascending: false })
                .limit(10);

            if (nearError) throw nearError;
            setNearbyBusinesses(nearData && nearData.length > 0 ? nearData as any[] : MOCK_BUSINESSES);

        } catch (err: any) {
            console.warn('⚠️ Fetch failed, using mock data:', err.message);
            setError(err.message);

            // Fallback
            setCategories(MOCK_CATEGORIES);
            setFeaturedBusinesses(MOCK_BUSINESSES);
            setNearbyBusinesses(MOCK_BUSINESSES);
        } finally {
            setLoading(false);
        }
    };

    useEffect(() => {
        fetchData();
    }, []);

    return {
        categories,
        featuredBusinesses,
        nearbyBusinesses,
        loading,
        error,
        refresh: fetchData
    };
};
