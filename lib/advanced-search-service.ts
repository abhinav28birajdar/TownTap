/**
 * ADVANCED SEARCH & FILTERS SERVICE
 * Intelligent search, filtering, sorting, and recommendations
 */

export interface SearchFilter {
  priceRange?: { min: number; max: number };
  rating?: number; // minimum rating
  distance?: number; // maximum distance in km
  categories?: string[];
  openNow?: boolean;
  hasDiscount?: boolean;
  deliveryAvailable?: boolean;
  tags?: string[];
  sortBy?: 'relevance' | 'rating' | 'distance' | 'price' | 'recency' | 'popularity';
  sortOrder?: 'asc' | 'desc';
}

export interface SearchResult {
  businessId: string;
  businessName: string;
  rating: number;
  reviewCount: number;
  distance: number;
  category: string;
  imageUrl: string;
  tags: string[];
  hasDiscount: boolean;
  discountPercentage?: number;
  deliveryTime: string;
  openNow: boolean;
  relevanceScore: number;
}

export interface SearchHistory {
  id: string;
  userId: string;
  query: string;
  timestamp: Date;
  resultsCount: number;
  clickedResult?: string;
}

class AdvancedSearchServiceClass {
  private searchHistoryCache = new Map<string, SearchHistory[]>();
  private suggestionsCache = new Map<string, string[]>();
  private filterPresetsCache = new Map<string, SearchFilter>();

  // SEARCH
  async searchBusinesses(
    query: string,
    latitude: number,
    longitude: number,
    filters?: SearchFilter
  ): Promise<SearchResult[]> {
    try {
      // Execute fuzzy search
      // Apply filters
      // Sort results
      // Rank by relevance
      // Cache results

      const results: SearchResult[] = [
        {
          businessId: 'biz1',
          businessName: 'Pizza Palace',
          rating: 4.7,
          reviewCount: 245,
          distance: 1.2,
          category: 'Restaurant',
          imageUrl: 'https://...',
          tags: ['pizzas', 'italian', 'family-friendly'],
          hasDiscount: true,
          discountPercentage: 20,
          deliveryTime: '25-30 mins',
          openNow: true,
          relevanceScore: 98,
        },
        {
          businessId: 'biz2',
          businessName: 'Pizza Express',
          rating: 4.3,
          reviewCount: 156,
          distance: 2.5,
          category: 'Restaurant',
          imageUrl: 'https://...',
          tags: ['pizzas', 'italian', 'casual'],
          hasDiscount: false,
          deliveryTime: '35-40 mins',
          openNow: true,
          relevanceScore: 85,
        },
        {
          businessId: 'biz3',
          businessName: 'Woodfire Pizzeria',
          rating: 4.9,
          reviewCount: 389,
          distance: 3.1,
          category: 'Restaurant',
          imageUrl: 'https://...',
          tags: ['pizzas', 'italian', 'premium'],
          hasDiscount: true,
          discountPercentage: 15,
          deliveryTime: '40-45 mins',
          openNow: true,
          relevanceScore: 92,
        },
      ];

      return results;
    } catch (error) {
      console.error('Failed to search businesses:', error);
      return [];
    }
  }

  async getSearchSuggestions(
    query: string,
    latitude: number,
    longitude: number
  ): Promise<string[]> {
    if (this.suggestionsCache.has(query)) {
      return this.suggestionsCache.get(query) || [];
    }

    try {
      const suggestions = [
        'Pizza Places',
        'Pizza for Delivery',
        'Pizza Restaurants',
        'Cheap Pizza',
        'Best Pizza Nearby',
      ];

      this.suggestionsCache.set(query, suggestions);
      return suggestions;
    } catch (error) {
      console.error('Failed to get suggestions:', error);
      return [];
    }
  }

  // FILTERING
  async advancedFilter(
    businesses: SearchResult[],
    filters: SearchFilter
  ): Promise<SearchResult[]> {
    try {
      let filtered = [...businesses];

      // Apply all filters
      if (filters.priceRange) {
        // Filter by price (would use product data)
      }
      if (filters.rating) {
        filtered = filtered.filter((b) => b.rating >= filters.rating!);
      }
      if (filters.distance) {
        filtered = filtered.filter((b) => b.distance <= filters.distance!);
      }
      if (filters.categories && filters.categories.length > 0) {
        filtered = filtered.filter((b) => filters.categories!.includes(b.category));
      }
      if (filters.openNow) {
        filtered = filtered.filter((b) => b.openNow);
      }
      if (filters.hasDiscount) {
        filtered = filtered.filter((b) => b.hasDiscount);
      }
      if (filters.deliveryAvailable) {
        filtered = filtered.filter((b) => b.deliveryTime);
      }

      // Sort results
      filtered.sort((a, b) => {
        const sortBy = filters.sortBy || 'relevance';
        const order = filters.sortOrder === 'asc' ? 1 : -1;

        switch (sortBy) {
          case 'rating':
            return (b.rating - a.rating) * order;
          case 'distance':
            return (a.distance - b.distance) * order;
          case 'price':
            return order; // Would need price data
          case 'popularity':
            return (b.reviewCount - a.reviewCount) * order;
          case 'relevance':
          default:
            return (b.relevanceScore - a.relevanceScore) * order;
        }
      });

      return filtered;
    } catch (error) {
      console.error('Failed to apply advanced filters:', error);
      return [];
    }
  }

  // SAVED FILTERS
  async saveFilterPreset(userId: string, name: string, filter: SearchFilter): Promise<string> {
    try {
      const presetId = `preset_${Date.now()}`;
      this.filterPresetsCache.set(presetId, filter);
      return presetId;
    } catch (error) {
      console.error('Failed to save filter preset:', error);
      return '';
    }
  }

  async getFilterPresets(userId: string): Promise<Array<{ id: string; name: string; filter: SearchFilter }>> {
    try {
      // Fetch user's saved presets
      return [
        {
          id: 'preset1',
          name: 'Budget Friendly',
          filter: { priceRange: { min: 0, max: 500 }, sortBy: 'price' },
        },
        {
          id: 'preset2',
          name: 'Top Rated',
          filter: { rating: 4.5, sortBy: 'rating', sortOrder: 'desc' },
        },
        {
          id: 'preset3',
          name: 'Nearby Fast Delivery',
          filter: { distance: 3, sortBy: 'distance', openNow: true },
        },
      ];
    } catch (error) {
      console.error('Failed to get filter presets:', error);
      return [];
    }
  }

  // SEARCH HISTORY
  async getSearchHistory(userId: string, limit: number = 10): Promise<SearchHistory[]> {
    if (this.searchHistoryCache.has(userId)) {
      return this.searchHistoryCache.get(userId)?.slice(-limit) || [];
    }

    try {
      const history: SearchHistory[] = [
        {
          id: 'search1',
          userId,
          query: 'pizza',
          timestamp: new Date(),
          resultsCount: 4,
          clickedResult: 'biz1',
        },
        {
          id: 'search2',
          userId,
          query: 'sushi',
          timestamp: new Date(Date.now() - 2 * 60 * 60 * 1000),
          resultsCount: 2,
        },
        {
          id: 'search3',
          userId,
          query: 'urgent care',
          timestamp: new Date(Date.now() - 24 * 60 * 60 * 1000),
          resultsCount: 5,
          clickedResult: 'biz3',
        },
      ];

      this.searchHistoryCache.set(userId, history);
      return history.slice(-limit);
    } catch (error) {
      console.error('Failed to get search history:', error);
      return [];
    }
  }

  async recordSearch(userId: string, query: string, resultsCount: number): Promise<void> {
    try {
      const history = this.searchHistoryCache.get(userId) || [];
      history.push({
        id: `search_${Date.now()}`,
        userId,
        query,
        timestamp: new Date(),
        resultsCount,
      });
      this.searchHistoryCache.set(userId, history);
    } catch (error) {
      console.error('Failed to record search:', error);
    }
  }

  async clearSearchHistory(userId: string): Promise<boolean> {
    try {
      this.searchHistoryCache.delete(userId);
      return true;
    } catch (error) {
      console.error('Failed to clear search history:', error);
      return false;
    }
  }

  // TRENDING SEARCHES
  async getTrendingSearches(latitude: number, longitude: number): Promise<string[]> {
    try {
      return [
        'Pizza',
        'Biryani',
        'Hair Salon',
        'Gym Membership',
        'Urgent Care',
        'groceries',
        'Plumber',
        'Electrician',
      ];
    } catch (error) {
      console.error('Failed to get trending searches:', error);
      return [];
    }
  }

  clearCache(): void {
    this.searchHistoryCache.clear();
    this.suggestionsCache.clear();
    this.filterPresetsCache.clear();
  }
}

export const advancedSearchService = new AdvancedSearchServiceClass();
export { AdvancedSearchServiceClass };
