/**
 * ADVANCED FEATURES HOOKS - ENHANCED
 * Custom hooks for new services with auto-refresh
 */

import {
    advancedBusinessInsightsService,
    advancedRatingsService,
    advancedSearchService,
    bookingReservationService,
    favoritesWishlistService,
    gamificationService,
    insuranceProtectionService,
    subscriptionMembershipService,
} from "@/lib";
import { useCallback, useEffect, useState } from "react";

// GAMIFICATION HOOK
export const useGamification = (
  userId: string,
  refreshInterval: number = 30000,
) => {
  const [badges, setBadges] = useState<any[]>([]);
  const [leaderboard, setLeaderboard] = useState<any[]>([]);
  const [level, setLevel] = useState<any>(null);
  const [streak, setStreak] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchGamificationData = useCallback(async () => {
    try {
      const [badgesData, leaderboardData, levelData, streakData] =
        await Promise.all([
          gamificationService.getUserBadges(userId),
          gamificationService.getLeaderboard("global"),
          gamificationService.getUserLevel(userId),
          gamificationService.getUserStreak(userId),
        ]);

      setBadges(badgesData);
      setLeaderboard(leaderboardData);
      setLevel(levelData);
      setStreak(streakData);
    } catch (error) {
      console.error("Failed to fetch gamification data:", error);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchGamificationData();
    const interval = setInterval(fetchGamificationData, refreshInterval);
    return () => clearInterval(interval);
  }, [fetchGamificationData, refreshInterval]);

  return {
    badges,
    leaderboard,
    level,
    streak,
    loading,
    refetch: fetchGamificationData,
  };
};

// FAVORITES & WISHLISTS HOOK
export const useFavoritesWishlist = (userId: string) => {
  const [favorites, setFavorites] = useState<any[]>([]);
  const [wishlists, setWishlists] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchFavoritesWishlist = useCallback(async () => {
    try {
      const [favData, wishlistData] = await Promise.all([
        favoritesWishlistService.getFavoritesBusinesses(userId),
        favoritesWishlistService.getUserWishlists(userId),
      ]);

      setFavorites(favData);
      setWishlists(wishlistData);
    } catch (error) {
      console.error("Failed to fetch favorites/wishlists:", error);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const addToFavorites = useCallback(
    async (businessId: string) => {
      await favoritesWishlistService.addToFavorites(userId, businessId as any);
      fetchFavoritesWishlist();
    },
    [userId, fetchFavoritesWishlist],
  );

  const removeFromFavorites = useCallback(
    async (businessId: string) => {
      await favoritesWishlistService.removeFromFavorites(userId, businessId);
      fetchFavoritesWishlist();
    },
    [userId, fetchFavoritesWishlist],
  );

  useEffect(() => {
    fetchFavoritesWishlist();
  }, [fetchFavoritesWishlist]);

  return {
    favorites,
    wishlists,
    loading,
    addToFavorites,
    removeFromFavorites,
    refetch: fetchFavoritesWishlist,
  };
};

// ADVANCED SEARCH HOOK
export const useAdvancedSearch = () => {
  const [results, setResults] = useState<any[]>([]);
  const [suggestions, setSuggestions] = useState<any[]>([]);
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const search = useCallback(
    async (
      query: string,
      latitude: number,
      longitude: number,
      filters?: any,
    ) => {
      setLoading(true);
      try {
        const searchResults = await advancedSearchService.searchBusinesses(
          query,
          latitude,
          longitude,
          filters,
        );
        setResults(searchResults);
      } catch (error) {
        console.error("Search failed:", error);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const getSuggestions = useCallback(
    async (query: string, lat: number, lng: number) => {
      const sug = await advancedSearchService.getSearchSuggestions(
        query,
        lat,
        lng,
      );
      setSuggestions(sug);
    },
    [],
  );

  const getSearchHistory = useCallback(async (userId: string) => {
    const hist = await advancedSearchService.getSearchHistory(userId);
    setHistory(hist);
  }, []);

  return {
    results,
    suggestions,
    history,
    loading,
    search,
    getSuggestions,
    getSearchHistory,
  };
};

// BOOKINGS HOOK
export const useBookings = (userId: string) => {
  const [bookings, setBookings] = useState<any[]>([]);
  const [availableSlots, setAvailableSlots] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);

  const fetchBookings = useCallback(async () => {
    try {
      const bookingsData = await bookingReservationService.getBookings(userId);
      setBookings(bookingsData);
    } catch (error) {
      console.error("Failed to fetch bookings:", error);
    }
  }, [userId]);

  const getTimeSlots = useCallback(
    async (businessId: string, serviceId: string, date: Date) => {
      try {
        setLoading(true);
        const slots = await bookingReservationService.getAvailableTimeSlots(
          businessId,
          serviceId,
          date,
        );
        setAvailableSlots(slots);
      } catch (error) {
        console.error("Failed to get time slots:", error);
      } finally {
        setLoading(false);
      }
    },
    [],
  );

  const createBooking = useCallback(
    async (bookingData: any) => {
      try {
        await bookingReservationService.createBooking(bookingData);
        fetchBookings();
      } catch (error) {
        console.error("Failed to create booking:", error);
      }
    },
    [fetchBookings],
  );

  useEffect(() => {
    fetchBookings();
  }, [fetchBookings]);

  return { bookings, availableSlots, loading, getTimeSlots, createBooking };
};

// SUBSCRIPTIONS HOOK
export const useSubscriptions = (userId: string) => {
  const [plans, setPlans] = useState<any[]>([]);
  const [activeSubscriptions, setActiveSubscriptions] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchSubscriptions = useCallback(async () => {
    try {
      const subData =
        await subscriptionMembershipService.getActiveSubscriptions(userId);
      setActiveSubscriptions(subData);
    } catch (error) {
      console.error("Failed to fetch subscriptions:", error);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const getAvailablePlans = useCallback(async (businessId: string) => {
    try {
      const plansData =
        await subscriptionMembershipService.getSubscriptionPlans(businessId);
      setPlans(plansData);
    } catch (error) {
      console.error("Failed to get plans:", error);
    }
  }, []);

  useEffect(() => {
    fetchSubscriptions();
  }, [fetchSubscriptions]);

  return {
    plans,
    activeSubscriptions,
    loading,
    getAvailablePlans,
    refetch: fetchSubscriptions,
  };
};

// RATINGS HOOK
export const useRatings = (businessId: string) => {
  const [summary, setSummary] = useState<any>(null);
  const [reviews, setReviews] = useState<any[]>([]);
  const [trends, setTrends] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchRatingData = useCallback(async () => {
    try {
      const summaryData =
        await advancedRatingsService.getReviewSummary(businessId);
      setSummary(summaryData);

      const trendsData = await advancedRatingsService.getReviewTrends(
        businessId,
        30,
      );
      setTrends(trendsData);
    } catch (error) {
      console.error("Failed to fetch rating data:", error);
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    fetchRatingData();
  }, [fetchRatingData]);

  return { summary, reviews, trends, loading };
};

// INSURANCE & PROTECTION HOOK
export const useInsuranceProtection = (userId: string) => {
  const [availablePlans, setAvailablePlans] = useState<any[]>([]);
  const [userPlans, setUserPlans] = useState<any[]>([]);
  const [claims, setClaims] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchInsuranceData = useCallback(async () => {
    try {
      const [plansData, userPlansData, claimsData] = await Promise.all([
        insuranceProtectionService.getAvailablePlans(),
        insuranceProtectionService.getUserProtectionPlans(userId),
        insuranceProtectionService.getUserClaims(userId),
      ]);

      setAvailablePlans(plansData);
      setUserPlans(userPlansData);
      setClaims(claimsData);
    } catch (error) {
      console.error("Failed to fetch insurance data:", error);
    } finally {
      setLoading(false);
    }
  }, [userId]);

  const subscribeToPlan = useCallback(
    async (planId: string) => {
      try {
        await insuranceProtectionService.subscribeToPlan(userId, planId);
        fetchInsuranceData();
      } catch (error) {
        console.error("Failed to subscribe to plan:", error);
      }
    },
    [userId, fetchInsuranceData],
  );

  useEffect(() => {
    fetchInsuranceData();
  }, [fetchInsuranceData]);

  return { availablePlans, userPlans, claims, loading, subscribeToPlan };
};

// BUSINESS INSIGHTS HOOK
export const useBusinessInsights = (businessId: string) => {
  const [insights, setInsights] = useState<any[]>([]);
  const [forecast, setForecast] = useState<any>(null);
  const [segments, setSegments] = useState<any>(null);
  const [optimizations, setOptimizations] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const fetchInsightsData = useCallback(async () => {
    try {
      const [insightsData, forecastData, segmentsData, optimizationsData] =
        await Promise.all([
          advancedBusinessInsightsService.getInsights(businessId),
          advancedBusinessInsightsService.getForecast(businessId),
          advancedBusinessInsightsService.analyzeCustomerSegments(businessId),
          advancedBusinessInsightsService.getPerformanceOptimizations(
            businessId,
          ),
        ]);

      setInsights(insightsData);
      setForecast(forecastData);
      setSegments(segmentsData);
      setOptimizations(optimizationsData);
    } catch (error) {
      console.error("Failed to fetch business insights:", error);
    } finally {
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    fetchInsightsData();
  }, [fetchInsightsData]);

  return { insights, forecast, segments, optimizations, loading };
};

// EXPORT ALL HOOKS
export const useAdvancedFeaturesEnhanced = {
  useGamification,
  useFavoritesWishlist,
  useAdvancedSearch,
  useBookings,
  useSubscriptions,
  useRatings,
  useInsuranceProtection,
  useBusinessInsights,
};
