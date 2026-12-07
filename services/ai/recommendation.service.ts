
export interface Recommendation {
    id: string;
    serviceId: string;
    businessId: string;
    title: string;
    description: string;
    imageUrl: string;
    score: number;
    reason: string; // e.g., "Because you booked Haircuts", "Trending in your area"
    price: number;
    discountedPrice?: number;
}

export interface UserPreferences {
    userId: string;
    favoriteCategories: string[];
    preferredPriceRange: { min: number; max: number };
    preferredDays: string[];
    preferredTimes: string[]; // e.g., "morning", "afternoon"
    accessibilityNeeds: string[];
}

export const RecommendationService = {
    // Mock AI recommendation engine (replace with actual AI/ML backend call)
    getRecommendations: async (userId: string): Promise<Recommendation[]> => {
        // In a real app, this would call an Edge Function or AI service
        // For now, we simulate "smart" recommendations based on logic
        console.log('Fetching AI recommendations for:', userId);

        // Simulate network delay
        await new Promise(resolve => setTimeout(resolve, 1000));

        return [
            {
                id: '1',
                serviceId: 'srv-123',
                businessId: 'biz-456',
                title: 'Summer Hair Refresh',
                description: 'Get a fresh look for the summer with our premium styling package.',
                imageUrl: 'https://images.unsplash.com/photo-1560869713-7d0a29430803?ixlib=rb-1.2.1&auto=format&fit=crop&w=500&q=60',
                score: 0.95,
                reason: 'Based on your last visit 3 months ago',
                price: 80,
                discountedPrice: 65,
            },
            {
                id: '2',
                serviceId: 'srv-789',
                businessId: 'biz-101',
                title: 'Deep Tissue Massage',
                description: 'Relax and recover with a 60-minute deep tissue massage.',
                imageUrl: 'https://images.unsplash.com/photo-1544161515-4ab6ce6db874?ixlib=rb-1.2.1&auto=format&fit=crop&w=500&q=60',
                score: 0.88,
                reason: 'Popular in your area this weekend',
                price: 90,
            },
            {
                id: '3',
                serviceId: 'srv-111',
                businessId: 'biz-222',
                title: 'Eco-Friendly Car Wash',
                description: 'Waterless wash and wax for a sparkling shine.',
                imageUrl: 'https://images.unsplash.com/photo-1520340356584-f9917d1eea6f?ixlib=rb-1.2.1&auto=format&fit=crop&w=500&q=60',
                score: 0.82,
                reason: 'Weather forecast: Sunny tomorrow',
                price: 35,
            },
            {
                id: '4',
                serviceId: 'srv-333',
                businessId: 'biz-444',
                title: 'Pet Grooming Special',
                description: 'Full grooming service for your furry friend.',
                imageUrl: 'https://images.unsplash.com/photo-1516734212186-a967f81ad0d7?ixlib=rb-1.2.1&auto=format&fit=crop&w=500&q=60',
                score: 0.75,
                reason: 'You viewed Pet Services recently',
                price: 50,
            }
        ];
    },

    getUserPreferences: async (userId: string): Promise<UserPreferences> => {
        // Mock fetch
        await new Promise(resolve => setTimeout(resolve, 500));
        return {
            userId,
            favoriteCategories: ['Hair', 'Spa', 'Automotive'],
            preferredPriceRange: { min: 20, max: 100 },
            preferredDays: ['Saturday', 'Sunday'],
            preferredTimes: ['morning'],
            accessibilityNeeds: []
        };
    },

    updatePreferences: async (userId: string, preferences: Partial<UserPreferences>) => {
        console.log('Updating preferences for', userId, preferences);
        await new Promise(resolve => setTimeout(resolve, 800));
        return true;
    }
};
