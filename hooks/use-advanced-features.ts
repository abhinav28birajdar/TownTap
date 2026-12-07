/**
 * Advanced Custom Hooks for LocalMart 3.0
 */

import { aiBusinessAssistant } from "@/lib/ai-business-assistant";
import { aiRecommendationService } from "@/lib/ai-recommendation-service";
import { businessAnalyticsService } from "@/lib/business-analytics-service";
import { communityService } from "@/lib/community-service";
import { deliveryTrackingService } from "@/lib/delivery-tracking-service";
import { hyperlocalFeedService } from "@/lib/hyperlocal-feed-service";
import { queuePredictionService } from "@/lib/queue-prediction-service";
import { walletService } from "@/lib/wallet-service";
import { useCallback, useEffect, useState } from "react";

/**
 * Hook for AI Recommendations
 */
export const useAIRecommendations = (
  userId: string,
  latitude: number,
  longitude: number,
) => {
  const [recommendations, setRecommendations] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadRecommendations();
  }, [userId]);

  const loadRecommendations = async () => {
    try {
      setLoading(true);
      const recs = await aiRecommendationService.getPersonalizedRecommendations(
        userId,
        latitude,
        longitude,
        8,
      );
      setRecommendations(recs);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const recordBehavior = useCallback(
    async (action: string, data: any) => {
      await aiRecommendationService.recordUserBehavior(
        userId,
        action as any,
        data,
      );
    },
    [userId],
  );

  return {
    recommendations,
    loading,
    error,
    recordBehavior,
    refetch: loadRecommendations,
  };
};

/**
 * Hook for Wallet Management
 */
export const useWallet = (userId: string | undefined) => {
  const [wallet, setWallet] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (userId) {
      loadWallet();
    }
  }, [userId]);

  const loadWallet = async () => {
    if (!userId) return;
    try {
      setLoading(true);
      const w = await walletService.getWallet(userId);
      if (!w) {
        // Create wallet if doesn't exist
        const newWallet = await walletService.createWallet(userId);
        setWallet(newWallet);
      } else {
        setWallet(w);
      }
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const addMoney = useCallback(
    async (amount: number, method: string) => {
      if (!userId) return { success: false };
      const result = await walletService.addMoneyToWallet(
        userId,
        amount,
        method,
      );
      if (result.success && result.transaction) {
        await loadWallet();
      }
      return result;
    },
    [userId],
  );

  const useForPayment = useCallback(
    async (amount: number, orderId: string) => {
      if (!userId) return { success: false };
      const result = await walletService.useWalletForPayment(
        userId,
        amount,
        orderId,
      );
      if (result.success) {
        await loadWallet();
      }
      return result;
    },
    [userId],
  );

  return {
    wallet,
    loading,
    error,
    addMoney,
    useForPayment,
    refetch: loadWallet,
  };
};

/**
 * Hook for Business Analytics
 */
export const useBusinessAnalytics = (
  businessId: string | undefined,
  days: number = 30,
) => {
  const [metrics, setMetrics] = useState<any>(null);
  const [insights, setInsights] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (businessId) {
      loadAnalytics();
    }
  }, [businessId, days]);

  const loadAnalytics = async () => {
    if (!businessId) return;
    try {
      setLoading(true);
      const [metricsData, insightsData] = await Promise.all([
        businessAnalyticsService.getBusinessMetrics(businessId, days),
        aiBusinessAssistant.getBusinessInsights(businessId),
      ]);
      setMetrics(metricsData);
      setInsights(insightsData);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return { metrics, insights, loading, error, refetch: loadAnalytics };
};

/**
 * Hook for Queue Prediction
 */
export const useQueuePrediction = (businessId: string | undefined) => {
  const [queueMetrics, setQueueMetrics] = useState<any>(null);
  const [waitTime, setWaitTime] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (businessId) {
      loadQueueData();
      const interval = setInterval(loadQueueData, 30000); // Refresh every 30 seconds
      return () => clearInterval(interval);
    }
  }, [businessId]);

  const loadQueueData = async () => {
    if (!businessId) return;
    try {
      setLoading(true);
      const metrics = await queuePredictionService.getQueueMetrics(businessId);
      setQueueMetrics(metrics);
      if (metrics) {
        setWaitTime(metrics.estimatedWaitMinutes);
      }
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const getStatus = useCallback(async () => {
    if (!businessId) return null;
    return await queuePredictionService.getQueueStatus(businessId);
  }, [businessId]);

  return {
    queueMetrics,
    waitTime,
    loading,
    error,
    getStatus,
    refetch: loadQueueData,
  };
};

/**
 * Hook for Hyperlocal Feed
 */
export const useHyperlocalFeed = (
  latitude: number,
  longitude: number,
  radius: number = 5,
) => {
  const [feed, setFeed] = useState<any[]>([]);
  const [offers, setOffers] = useState<any[]>([]);
  const [stories, setStories] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadFeed();
  }, [latitude, longitude]);

  const loadFeed = async () => {
    try {
      setLoading(true);
      const [feedData, offersData, storiesData] = await Promise.all([
        hyperlocalFeedService.getNearbyFeed(latitude, longitude, radius, 20),
        hyperlocalFeedService.getNearbyOffers(latitude, longitude, radius),
        hyperlocalFeedService.getBusinessStories(latitude, longitude, radius),
      ]);
      setFeed(feedData);
      setOffers(offersData);
      setStories(storiesData);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const toggleLike = useCallback(async (postId: string, userId: string) => {
    return await hyperlocalFeedService.togglePostLike(postId, userId);
  }, []);

  return {
    feed,
    offers,
    stories,
    loading,
    error,
    toggleLike,
    refetch: loadFeed,
  };
};

/**
 * Hook for Delivery Tracking
 */
export const useDeliveryTracking = (deliveryId: string | undefined) => {
  const [delivery, setDelivery] = useState<any>(null);
  const [location, setLocation] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (deliveryId) {
      loadDelivery();
      const interval = setInterval(loadDelivery, 10000); // Refresh every 10 seconds
      return () => clearInterval(interval);
    }
  }, [deliveryId]);

  const loadDelivery = async () => {
    if (!deliveryId) return;
    try {
      setLoading(true);
      const delivery = await deliveryTrackingService.trackDelivery(deliveryId);
      setDelivery(delivery);
      if (delivery?.current_location) {
        setLocation(delivery.current_location);
      }
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const updateStatus = useCallback(
    async (status: string, notes?: string) => {
      if (!deliveryId) return false;
      return await deliveryTrackingService.updateDeliveryStatus(
        deliveryId,
        status as any,
        notes,
      );
    },
    [deliveryId],
  );

  return {
    delivery,
    location,
    loading,
    error,
    updateStatus,
    refetch: loadDelivery,
  };
};

/**
 * Hook for Community Groups
 */
export const useCommunityGroups = (
  latitude: number,
  longitude: number,
  userId: string,
) => {
  const [groups, setGroups] = useState<any[]>([]);
  const [userGroups, setUserGroups] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadGroups();
  }, [userId]);

  const loadGroups = async () => {
    try {
      setLoading(true);
      const [nearbyGroups, uGroups] = await Promise.all([
        communityService.getNearbyGroups(latitude, longitude),
        communityService.getUserGroups(userId),
      ]);
      setGroups(nearbyGroups);
      setUserGroups(uGroups);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  const joinGroup = useCallback(
    async (groupId: string) => {
      const success = await communityService.joinGroup(groupId, userId);
      if (success) {
        await loadGroups();
      }
      return success;
    },
    [userId],
  );

  const leaveGroup = useCallback(
    async (groupId: string) => {
      const success = await communityService.leaveGroup(groupId, userId);
      if (success) {
        await loadGroups();
      }
      return success;
    },
    [userId],
  );

  return {
    groups,
    userGroups,
    loading,
    error,
    joinGroup,
    leaveGroup,
    refetch: loadGroups,
  };
};

/**
 * Hook for Business Insights
 */
export const useBusinessInsights = (businessId: string | undefined) => {
  const [insights, setInsights] = useState<any[]>([]);
  const [stockAlerts, setStockAlerts] = useState<any[]>([]);
  const [pricingRecommendations, setPricingRecommendations] = useState<any[]>(
    [],
  );
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (businessId) {
      loadInsights();
    }
  }, [businessId]);

  const loadInsights = async () => {
    if (!businessId) return;
    try {
      setLoading(true);
      const [insightsData, alertsData, pricingData] = await Promise.all([
        aiBusinessAssistant.getBusinessInsights(businessId),
        aiBusinessAssistant.getStockAlerts(businessId),
        aiBusinessAssistant.getPricingRecommendations(businessId),
      ]);
      setInsights(insightsData);
      setStockAlerts(alertsData);
      setPricingRecommendations(pricingData);
      setError(null);
    } catch (err: any) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  };

  return {
    insights,
    stockAlerts,
    pricingRecommendations,
    loading,
    error,
    refetch: loadInsights,
  };
};
