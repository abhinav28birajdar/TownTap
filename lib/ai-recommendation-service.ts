/**
 * AI Recommendations Engine
 * Provides smart recommendations based on user behavior, location, time, and preferences
 */

import { Database } from "./database.types";
import { supabase } from "./supabase";

export type Business = Database["public"]["Tables"]["businesses"]["Row"];
export type UserBehavior = {
  userId: string;
  viewedBusinessIds: string[];
  viewedCategoryIds: string[];
  bookingHistory: string[];
  avgSpending: number;
  lastSearchQuery: string;
  timeOfDayPreference: "morning" | "afternoon" | "evening" | "night";
  locationPreference: { latitude: number; longitude: number };
};

export class AIRecommendationService {
  private userBehaviorCache: Map<string, UserBehavior> = new Map();

  /**
   * Get personalized recommendations for a user
   */
  async getPersonalizedRecommendations(
    userId: string,
    latitude: number,
    longitude: number,
    limit: number = 8,
  ): Promise<Business[]> {
    try {
      // Get user behavior
      const behavior = await this.getUserBehavior(userId);

      // Get time-based recommendations
      const timeBasedBusinesses = await this.getTimeBasedRecommendations(
        latitude,
        longitude,
      );

      // Get category-based recommendations
      const categoryBasedBusinesses =
        await this.getCategoryBasedRecommendations(
          behavior,
          latitude,
          longitude,
        );

      // Get trending businesses nearby
      const trendingBusinesses = await this.getTrendingBusinesses(
        latitude,
        longitude,
      );

      // Merge and deduplicate
      const allRecommendations = [
        ...timeBasedBusinesses,
        ...categoryBasedBusinesses,
        ...trendingBusinesses,
      ];

      const uniqueBusinesses = Array.from(
        new Map(allRecommendations.map((b) => [b.id, b])).values(),
      ).slice(0, limit);

      return uniqueBusinesses;
    } catch (error) {
      console.error("Error getting personalized recommendations:", error);
      return [];
    }
  }

  /**
   * Get recommendations based on time of day
   */
  async getTimeBasedRecommendations(
    latitude: number,
    longitude: number,
  ): Promise<Business[]> {
    try {
      const hour = new Date().getHours();
      let category = "food"; // Default to food for testing

      if (hour >= 6 && hour < 9) {
        category = "cafes"; // Breakfast time
      } else if (hour >= 12 && hour < 14) {
        category = "restaurants"; // Lunch time
      } else if (hour >= 18 && hour < 21) {
        category = "restaurants"; // Dinner time
      } else if (hour >= 9 && hour < 17) {
        category = "services"; // Working hours
      }

      const { data, error } = await supabase
        .from("businesses")
        .select()
        .eq("is_online", true)
        .order("rating", { ascending: false })
        .limit(5);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error getting time-based recommendations:", error);
      return [];
    }
  }

  /**
   * Get recommendations based on user's category preferences
   */
  async getCategoryBasedRecommendations(
    behavior: UserBehavior,
    latitude: number,
    longitude: number,
  ): Promise<Business[]> {
    try {
      if (behavior.viewedCategoryIds.length === 0) {
        return [];
      }

      const { data, error } = await supabase
        .from("businesses")
        .select()
        .in("category_id", behavior.viewedCategoryIds)
        .eq("is_online", true)
        .order("rating", { ascending: false })
        .limit(5);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error getting category-based recommendations:", error);
      return [];
    }
  }

  /**
   * Get trending businesses in the area
   */
  async getTrendingBusinesses(
    latitude: number,
    longitude: number,
  ): Promise<Business[]> {
    try {
      const { data, error } = await supabase
        .from("businesses")
        .select()
        .eq("is_online", true)
        .gte("rating", 4.0)
        .order("views_count", { ascending: false })
        .limit(5);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error getting trending businesses:", error);
      return [];
    }
  }

  /**
   * Record user behavior
   */
  async recordUserBehavior(
    userId: string,
    action: "view_business" | "view_category" | "book_service" | "search",
    data: any,
  ): Promise<void> {
    try {
      // Store behavior data in realtime analytics
      await supabase.from("user_behavior_logs").insert({
        user_id: userId,
        action_type: action,
        action_data: data,
        created_at: new Date().toISOString(),
      });

      // Update cache
      const behavior = await this.getUserBehavior(userId);
      this.userBehaviorCache.set(userId, behavior);
    } catch (error) {
      console.error("Error recording user behavior:", error);
    }
  }

  /**
   * Get detailed user behavior profile
   */
  private async getUserBehavior(userId: string): Promise<UserBehavior> {
    // Check cache first
    if (this.userBehaviorCache.has(userId)) {
      return this.userBehaviorCache.get(userId)!;
    }

    try {
      // Get behavior logs from last 30 days
      const thirtyDaysAgo = new Date();
      thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

      const { data: logs, error } = await supabase
        .from("user_behavior_logs")
        .select()
        .eq("user_id", userId)
        .gte("created_at", thirtyDaysAgo.toISOString());

      if (error) throw error;

      const viewedBusinessIds = new Set<string>();
      const viewedCategoryIds = new Set<string>();
      const bookingHistory: string[] = [];
      let totalSpending = 0;
      let transactionCount = 0;

      (logs || []).forEach((log: any) => {
        if (
          log.action_type === "view_business" &&
          log.action_data?.business_id
        ) {
          viewedBusinessIds.add(log.action_data.business_id);
        }
        if (
          log.action_type === "view_category" &&
          log.action_data?.category_id
        ) {
          viewedCategoryIds.add(log.action_data.category_id);
        }
        if (log.action_type === "book_service" && log.action_data?.order_id) {
          bookingHistory.push(log.action_data.order_id);
          totalSpending += log.action_data?.amount || 0;
          transactionCount++;
        }
      });

      const behavior: UserBehavior = {
        userId,
        viewedBusinessIds: Array.from(viewedBusinessIds),
        viewedCategoryIds: Array.from(viewedCategoryIds),
        bookingHistory,
        avgSpending:
          transactionCount > 0 ? totalSpending / transactionCount : 0,
        lastSearchQuery: "",
        timeOfDayPreference: "afternoon",
        locationPreference: { latitude: 0, longitude: 0 },
      };

      this.userBehaviorCache.set(userId, behavior);
      return behavior;
    } catch (error) {
      console.error("Error getting user behavior:", error);
      return {
        userId,
        viewedBusinessIds: [],
        viewedCategoryIds: [],
        bookingHistory: [],
        avgSpending: 0,
        lastSearchQuery: "",
        timeOfDayPreference: "afternoon",
        locationPreference: { latitude: 0, longitude: 0 },
      };
    }
  }

  /**
   * Get smart search suggestions
   */
  async getSmartSearchSuggestions(
    query: string,
    latitude: number,
    longitude: number,
  ) {
    try {
      const { data: businesses, error } = await supabase
        .from("businesses")
        .select()
        .ilike("name", `%${query}%`)
        .eq("is_online", true)
        .limit(5);

      if (error) throw error;

      return {
        query,
        suggestions: {
          businesses: businesses || [],
          categories: await this.getCategorySuggestions(query),
        },
      };
    } catch (error) {
      console.error("Error getting search suggestions:", error);
      return { query, suggestions: { businesses: [], categories: [] } };
    }
  }

  /**
   * Get category suggestions based on search query
   */
  private async getCategorySuggestions(query: string) {
    try {
      const { data, error } = await supabase
        .from("categories")
        .select()
        .ilike("name", `%${query}%`)
        .limit(3);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error getting category suggestions:", error);
      return [];
    }
  }

  /**
   * Get demand prediction for businesses
   */
  async getDemandPrediction(businessId: string) {
    try {
      const now = new Date();
      const hour = now.getHours();

      // Get historical booking data
      const { data: bookings, error } = await supabase
        .from("bookings")
        .select()
        .eq("business_id", businessId)
        .gte(
          "created_at",
          new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        );

      if (error) throw error;

      // Analyze patterns
      const hourlyPatterns = new Map<number, number>();
      (bookings || []).forEach((booking: any) => {
        const bookingHour = new Date(booking.created_at).getHours();
        hourlyPatterns.set(
          bookingHour,
          (hourlyPatterns.get(bookingHour) || 0) + 1,
        );
      });

      const expectedDemand = hourlyPatterns.get(hour) || 0;
      const averageDemand = (bookings?.length || 0) / 24;

      return {
        businessId,
        expectedDemand,
        averageDemand,
        demandLevel: expectedDemand > averageDemand * 1.5 ? "high" : "normal",
        suggestedStaffing: Math.ceil(expectedDemand / 3),
      };
    } catch (error) {
      console.error("Error getting demand prediction:", error);
      return null;
    }
  }

  /**
   * Clear cache (for memory management)
   */
  clearCache() {
    this.userBehaviorCache.clear();
  }
}

export const aiRecommendationService = new AIRecommendationService();
