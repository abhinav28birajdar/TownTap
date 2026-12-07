/**
 * LOCALMART 3.0 - INTEGRATION GUIDE
 * Complete guide for implementing features in screens and components
 */

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * SECTION 1: AI RECOMMENDATIONS - INTEGRATION EXAMPLE
 * ═══════════════════════════════════════════════════════════════════════════
 */

// SCREEN: app/(tabs)/discover.tsx

import { useAuth } from "@/contexts/auth-context";
import { AIRecommendationService } from "@/lib/ai-recommendation-service";
import React, { useEffect, useState } from "react";
import { FlatList, RefreshControl, View } from "react-native";

export default function DiscoverScreen() {
  const { user } = useAuth();
  const [recommendations, setRecommendations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [userLocation, setUserLocation] = useState<{
    latitude: number;
    longitude: number;
  } | null>(null);

  useEffect(() => {
    if (user) {
      loadRecommendations();
      recordUserAction();
    }
  }, [user, userLocation]);

  const loadRecommendations = async () => {
    try {
      if (!userLocation) return;

      const recs = await AIRecommendationService.getPersonalizedRecommendations(
        user.id,
        userLocation.latitude,
        userLocation.longitude,
        10,
      );

      setRecommendations(recs);
    } catch (error) {
      console.error("Failed to load recommendations:", error);
    } finally {
      setLoading(false);
    }
  };

  const recordUserAction = async () => {
    // Track user viewing the discover page
    await AIRecommendationService.recordUserBehavior(user.id, "view_discover", {
      timestamp: new Date(),
    });
  };

  return (
    <View style={{ flex: 1 }}>
      <FlatList
        data={recommendations}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <BusinessCard
            business={item}
            onPress={() => {
              // Track business view
              AIRecommendationService.recordUserBehavior(
                user.id,
                "view_business",
                {
                  businessId: item.id,
                  rating: item.rating,
                },
              );
              // Navigate to business
            }}
          />
        )}
        refreshControl={
          <RefreshControl
            refreshing={loading}
            onRefresh={loadRecommendations}
          />
        }
      />
    </View>
  );
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * SECTION 2: WALLET SYSTEM - INTEGRATION EXAMPLE
 * ═══════════════════════════════════════════════════════════════════════════
 */

// SCREEN: app/(tabs)/wallet.tsx

import { PaymentUtils } from "@/lib/advanced-utilities";
import { WalletService } from "@/lib/wallet-service";
import React from "react";
import { ScrollView, Text, TouchableOpacity } from "react-native";

export default function WalletScreen() {
  const { user } = useAuth();
  const [wallet, setWallet] = useState(null);
  const [transactions, setTransactions] = useState([]);

  useEffect(() => {
    if (user) {
      loadWallet();
      loadTransactions();
    }
  }, [user]);

  const loadWallet = async () => {
    try {
      let userWallet = await WalletService.getWallet(user.id);
      if (!userWallet) {
        userWallet = await WalletService.createWallet(user.id);
      }
      setWallet(userWallet);
    } catch (error) {
      console.error("Failed to load wallet:", error);
    }
  };

  const loadTransactions = async () => {
    try {
      const txns = await WalletService.getWalletTransactions(user.id, 50, 0);
      setTransactions(txns);
    } catch (error) {
      console.error("Failed to load transactions:", error);
    }
  };

  const handleAddMoney = async (amount: number) => {
    try {
      const result = await WalletService.addMoneyToWallet(
        user.id,
        amount,
        "upi",
      );
      if (result.success) {
        await loadWallet();
        await loadTransactions();
        // Show success toast
      }
    } catch (error) {
      console.error("Failed to add money:", error);
    }
  };

  const handleApplyReferral = async (referralCode: string) => {
    try {
      const result = await WalletService.applyReferralCode(
        user.id,
        referralCode,
      );
      if (result.success) {
        await loadWallet();
        // Show success: Earned ₹100 with referral code!
      }
    } catch (error) {
      console.error("Failed to apply referral:", error);
    }
  };

  return (
    <ScrollView>
      {/* Wallet Card */}
      <View style={{ padding: 16 }}>
        <Text style={{ fontSize: 24, fontWeight: "bold" }}>
          Balance: {PaymentUtils.formatCurrency(wallet?.balance || 0, "INR")}
        </Text>
        <Text style={{ fontSize: 12 }}>
          Loyalty Points: {wallet?.loyaltyPoints || 0}
        </Text>
      </View>

      {/* Action Buttons */}
      <TouchableOpacity onPress={() => handleAddMoney(1000)}>
        <Text>Add ₹1000</Text>
      </TouchableOpacity>

      {/* Transactions List */}
      <View>
        {transactions.map((txn) => (
          <View key={txn.id} style={{ padding: 12, borderBottomWidth: 1 }}>
            <Text>{txn.description}</Text>
            <Text style={{ color: txn.type === "credit" ? "green" : "red" }}>
              {txn.type === "credit" ? "+" : "-"}
              {PaymentUtils.formatCurrency(txn.amount, "INR")}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * SECTION 3: BUSINESS ANALYTICS - INTEGRATION EXAMPLE
 * ═══════════════════════════════════════════════════════════════════════════
 */

// SCREEN: app/business/dashboard.tsx

import { AIBusinessAssistant } from "@/lib/ai-business-assistant";
import { BusinessAnalyticsService } from "@/lib/business-analytics-service";
import React from "react";
import { LineChart } from "react-native-chart-kit";

export default function BusinessDashboard() {
  const { user } = useAuth(); // Business owner
  const businessId = user.businessId;

  const [metrics, setMetrics] = useState(null);
  const [insights, setInsights] = useState([]);
  const [days, setDays] = useState(30);

  useEffect(() => {
    loadBusinessData();
  }, [days]);

  const loadBusinessData = async () => {
    try {
      // Load metrics
      const businessMetrics = await BusinessAnalyticsService.getBusinessMetrics(
        businessId,
        days,
      );
      setMetrics(businessMetrics);

      // Load insights
      const businessInsights =
        await AIBusinessAssistant.getBusinessInsights(businessId);
      setInsights(businessInsights);
    } catch (error) {
      console.error("Failed to load business data:", error);
    }
  };

  // Render metrics
  if (!metrics) return <Text>Loading...</Text>;

  return (
    <View>
      {/* Key Metrics */}
      <View>
        <Text>Total Orders: {metrics.totalOrders}</Text>
        <Text>Total Revenue: ₹{metrics.totalRevenue}</Text>
        <Text>Rating: {metrics.averageRating}</Text>
      </View>

      {/* Revenue Chart */}
      <LineChart
        data={metrics.dailyReports}
        width={400}
        height={200}
        chartConfig={{ backgroundColor: "#1cc910" }}
      />

      {/* AI Insights */}
      {insights.map((insight) => (
        <View key={insight.id} style={{ padding: 12, marginVertical: 8 }}>
          <Text style={{ fontWeight: "bold" }}>{insight.title}</Text>
          <Text>{insight.description}</Text>
          <Text style={{ color: "#666" }}>{insight.action}</Text>
        </View>
      ))}

      {/* Period Selector */}
      <View style={{ flexDirection: "row" }}>
        {[7, 30, 90].map((d) => (
          <TouchableOpacity
            key={d}
            onPress={() => setDays(d)}
            style={{
              padding: 8,
              marginHorizontal: 4,
              backgroundColor: days === d ? "#6366F1" : "#ccc",
            }}
          >
            <Text>{d}d</Text>
          </TouchableOpacity>
        ))}
      </View>
    </View>
  );
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * SECTION 4: QUEUE MANAGEMENT - INTEGRATION EXAMPLE
 * ═══════════════════════════════════════════════════════════════════════════
 */

// SCREEN: app/booking/queue-status.tsx

import { QueuePredictionService } from "@/lib/queue-prediction-service";
import React, { useRef } from "react";

export default function QueueStatusScreen() {
  const businessId = "business-123";
  const [queueMetrics, setQueueMetrics] = useState(null);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const intervalRef = useRef(null);

  useEffect(() => {
    loadQueueMetrics();

    // Auto-refresh every 30 seconds
    if (autoRefresh) {
      intervalRef.current = setInterval(() => {
        loadQueueMetrics();
      }, 30000);
    }

    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [autoRefresh]);

  const loadQueueMetrics = async () => {
    try {
      const metrics = await QueuePredictionService.getQueueMetrics(businessId);
      setQueueMetrics(metrics);
    } catch (error) {
      console.error("Failed to load queue metrics:", error);
    }
  };

  if (!queueMetrics) return <Text>Loading...</Text>;

  const statusColor =
    queueMetrics.isBusy > 60
      ? "red"
      : queueMetrics.isBusy > 30
        ? "orange"
        : "green";

  return (
    <View>
      <Text style={{ fontSize: 24, fontWeight: "bold" }}>Queue Status</Text>

      {/* Queue Info */}
      <View style={{ marginVertical: 20 }}>
        <Text style={{ fontSize: 18 }}>
          Current Queue: {queueMetrics.currentQueueLength} people
        </Text>
        <Text style={{ fontSize: 18, color: statusColor }}>
          Wait Time: {queueMetrics.estimatedWaitMinutes} mins
        </Text>
      </View>

      {/* Occupancy */}
      <Text>Occupancy: {queueMetrics.occupancyRate.toFixed(1)}%</Text>

      {/* Next 4 hours prediction */}
      <View>
        <Text style={{ fontWeight: "bold" }}>Next 4 Hours:</Text>
        {queueMetrics.predictions.map((pred, idx) => (
          <Text key={idx}>
            {idx + 1}h: {pred.estimatedWaitMinutes}m (Peak:{" "}
            {pred.isPeakHour ? "Yes" : "No"})
          </Text>
        ))}
      </View>
    </View>
  );
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * SECTION 5: DELIVERY TRACKING - INTEGRATION EXAMPLE
 * ═══════════════════════════════════════════════════════════════════════════
 */

// SCREEN: app/orders/delivery-tracking.tsx (Already created, here's integration pattern)

import { DeliveryTrackingService } from "@/lib/delivery-tracking-service";
import MapView, { Marker } from "react-native-maps";

export default function DeliveryTrackingScreen({ orderId }: any) {
  const [delivery, setDelivery] = useState(null);
  const [driverLocation, setDriverLocation] = useState(null);

  useEffect(() => {
    const loadDelivery = async () => {
      try {
        // Get delivery info
        const deliveryInfo =
          await DeliveryTrackingService.trackDelivery(orderId);
        setDelivery(deliveryInfo);
        setDriverLocation({
          latitude: deliveryInfo.currentLatitude,
          longitude: deliveryInfo.currentLongitude,
        });
      } catch (error) {
        console.error("Failed to load delivery:", error);
      }
    };

    loadDelivery();

    // Refresh every 10 seconds
    const interval = setInterval(loadDelivery, 10000);
    return () => clearInterval(interval);
  }, [orderId]);

  return (
    <View style={{ flex: 1 }}>
      {/* Map */}
      {driverLocation && (
        <MapView
          style={{ flex: 0.6 }}
          initialRegion={{
            latitude: driverLocation.latitude,
            longitude: driverLocation.longitude,
            latitudeDelta: 0.05,
            longitudeDelta: 0.05,
          }}
        >
          <Marker coordinate={driverLocation} title="Driver" />
        </MapView>
      )}

      {/* Status & ETA */}
      <View style={{ flex: 0.4, padding: 16 }}>
        <Text style={{ fontSize: 18, fontWeight: "bold" }}>
          {delivery?.status || "Loading..."}
        </Text>
        <Text style={{ fontSize: 16 }}>
          ETA: {delivery?.etaMinutes} min ({delivery?.remainingDistance} km)
        </Text>

        {/* Driver Info */}
        <View style={{ marginTop: 16 }}>
          <Text style={{ fontWeight: "bold" }}>{delivery?.driverName}</Text>
          <Text>Rating: {delivery?.driverRating}</Text>
          <Text>Vehicle: {delivery?.vehicleType}</Text>
        </View>
      </View>
    </View>
  );
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * SECTION 6: COMMUNITY FEATURES - INTEGRATION EXAMPLE
 * ═══════════════════════════════════════════════════════════════════════════
 */

// SCREEN: app/(tabs)/community.tsx

import { CommunityService } from "@/lib/community-service";

export default function CommunityScreen() {
  const { user } = useAuth();
  const [groups, setGroups] = useState([]);
  const [userLocation, setUserLocation] = useState(null);

  useEffect(() => {
    if (userLocation) {
      loadNearbyGroups();
    }
  }, [userLocation]);

  const loadNearbyGroups = async () => {
    try {
      const nearbyGroups = await CommunityService.getNearbyGroups(
        userLocation.latitude,
        userLocation.longitude,
        5,
        20,
      );
      setGroups(nearbyGroups);
    } catch (error) {
      console.error("Failed to load groups:", error);
    }
  };

  const handleJoinGroup = async (groupId: string) => {
    try {
      const success = await CommunityService.joinGroup(groupId, user.id);
      if (success) {
        // Reload groups
        await loadNearbyGroups();
        // Show toast: Joined group!
      }
    } catch (error) {
      console.error("Failed to join group:", error);
    }
  };

  return (
    <View style={{ flex: 1, padding: 16 }}>
      <Text style={{ fontSize: 24, fontWeight: "bold", marginBottom: 16 }}>
        Nearby Groups
      </Text>

      <FlatList
        data={groups}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <View
            style={{
              padding: 12,
              marginVertical: 8,
              backgroundColor: "#f5f5f5",
              borderRadius: 8,
            }}
          >
            <Text style={{ fontWeight: "bold", fontSize: 16 }}>
              {item.name}
            </Text>
            <Text style={{ color: "#666" }}>{item.memberCount} members</Text>
            <TouchableOpacity
              onPress={() => handleJoinGroup(item.id)}
              style={{ marginTop: 8, backgroundColor: "#6366F1", padding: 8 }}
            >
              <Text style={{ color: "white" }}>Join</Text>
            </TouchableOpacity>
          </View>
        )}
      />
    </View>
  );
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * SECTION 7: USING CUSTOM HOOKS - SIMPLIFIED PATTERN
 * ═══════════════════════════════════════════════════════════════════════════
 */

// SCREEN: app/(tabs)/simplified-home.tsx

import {
    useAIRecommendations,
    useDeliveryTracking,
    useQueuePrediction,
    useWallet,
} from "@/hooks/use-advanced-features";

export default function SimplifiedHomeScreen() {
  const { user } = useAuth();

  // Get recommendations with one hook
  const { recommendations, loading, error } = useAIRecommendations(
    user.id,
    userLocation.lat,
    userLocation.lng,
  );

  // Get wallet with one hook
  const { wallet, addMoney } = useWallet(user.id);

  // Get queue prediction with auto-refresh
  const { queueMetrics, waitTime } = useQueuePrediction("business-123");

  // Get delivery tracking with auto-refresh
  const { delivery, location } = useDeliveryTracking("delivery-456");

  if (loading) return <Text>Loading...</Text>;

  return (
    <ScrollView>
      {/* Recommendations */}
      <View>
        <Text style={{ fontWeight: "bold" }}>Recommended For You</Text>
        {recommendations?.map((business) => (
          <BusinessCard key={business.id} business={business} />
        ))}
      </View>

      {/* Wallet Balance */}
      <View>
        <Text>Wallet Balance: {wallet?.balance}</Text>
        <TouchableOpacity onPress={() => addMoney(1000)}>
          <Text>Add Money</Text>
        </TouchableOpacity>
      </View>

      {/* Queue Status */}
      <View>
        <Text>Queue: {queueMetrics?.currentQueueLength} people</Text>
        <Text>Wait: {waitTime} mins</Text>
      </View>

      {/* Delivery Tracking */}
      {delivery && (
        <View>
          <Text>Order Status: {delivery.status}</Text>
          <Text>ETA: {delivery.etaMinutes} mins</Text>
        </View>
      )}
    </ScrollView>
  );
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * SECTION 8: UTILIZING UTILITIES
 * ═══════════════════════════════════════════════════════════════════════════
 */

import {
    LocationUtils,
    RatingUtils,
    TimeUtils,
    ValidationUtils
} from "@/lib/advanced-utilities";

// Distance calculation
const distance = LocationUtils.calculateDistance(
  12.9716,
  77.5946,
  12.9352,
  77.6246,
);
console.log(`Distance: ${distance} km`);

// Currency formatting
const price = PaymentUtils.formatCurrency(1500, "INR");
console.log(`Price: ${price}`); // "₹1,500.00"

// Validation
const isValidPhone = ValidationUtils.isValidPhone("9876543210");
const isValidUPI = ValidationUtils.isValidUPI("user@okhdfcbank");

// Time formatting
const relativeTime = TimeUtils.formatTime(new Date(Date.now() - 3600000));
console.log(`Posted ${relativeTime} ago`); // "Posted 1h ago"

// Rating utilities
const color = RatingUtils.getRatingColor(4.5); // Returns color for rating
const label = RatingUtils.getRatingLabel(4.5); // "Excellent"

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * SECTION 9: DESIGN SYSTEM - GLASSMORPHISM COMPONENTS
 * ═══════════════════════════════════════════════════════════════════════════
 */

// COMPONENT: app/(tabs)/home-with-glassmorphism.tsx

import {
    GlassBackground,
    GlassButton,
    GlassCard,
    GlassFeaturedOffer,
    GlassInput,
    GlassStatsCard,
} from "@/components/ui/glassmorphism";

export default function HomeWithGlassmorphism() {
  return (
    <GlassBackground>
      {/* Search Bar */}
      <GlassInput placeholder="Search businesses..." icon="search" />

      {/* Stats */}
      <View
        style={{
          flexDirection: "row",
          justifyContent: "space-between",
          padding: 16,
        }}
      >
        <GlassStatsCard label="Orders" value="42" icon="shopping-cart" />
        <GlassStatsCard label="Savings" value="₹2,450" icon="wallet" />
      </View>

      {/* Featured Offers */}
      <ScrollView
        horizontal
        style={{ paddingHorizontal: 16, marginVertical: 16 }}
      >
        <GlassFeaturedOffer
          businessName="Pizza Palace"
          discount={50}
          description="Fresh pizzas, 50% off"
          expiresIn="2 hours"
        />
        <GlassFeaturedOffer
          businessName="Hair Salon"
          discount={100}
          description="Premium haircut with offer"
          expiresIn="5 hours"
        />
      </ScrollView>

      {/* Action Card */}
      <GlassCard style={{ padding: 20, margin: 16 }}>
        <Text style={{ fontSize: 18, fontWeight: "bold", color: "white" }}>
          Ready to explore?
        </Text>
        <GlassButton
          title="Discover Nearby"
          onPress={() => navigation.navigate("Discover")}
          variant="primary"
          size="medium"
          style={{ marginTop: 16 }}
        />
      </GlassCard>
    </GlassBackground>
  );
}

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * TIPS & BEST PRACTICES
 * ═══════════════════════════════════════════════════════════════════════════
 *
 * 1. CACHING
 *    - Services cache data automatically
 *    - Use CacheManager for custom caching
 *    - Clear cache on app startup if needed
 *
 * 2. ERROR HANDLING
 *    - All services have try-catch
 *    - Show user-friendly error messages
 *    - Use ErrorHandler.formatErrorMessage()
 *
 * 3. REAL-TIME UPDATES
 *    - Queue updates every 30 seconds
 *    - Delivery tracking every 10 seconds
 *    - Customizable in service files
 *
 * 4. PERFORMANCE
 *    - Use custom hooks instead of direct service calls
 *    - Hooks handle loading/error states
 *    - Implement pagination with offset parameter
 *
 * 5. LOCATION SERVICES
 *    - All features require user location
 *    - Request permissions properly
 *    - Store location in context/store
 *
 * 6. AUTHENTICATION
 *    - All services require user.id
 *    - Ensure Auth context is available
 *    - Business features need businessId
 *
 * 7. DATABASE
 *    - Services are ready for Supabase
 *    - Currently using demo data
 *    - Replace demo data with RPC calls
 */

export const INTEGRATION_GUIDE = `
LocalMart 3.0 Integration Guide
Complete examples for all features are provided above.
Follow the patterns to integrate features into your screens.
`;
