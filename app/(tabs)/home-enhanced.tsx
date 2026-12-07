/**
 * Enhanced Customer Home Screen
 * Features: Personalized recommendations, hyperlocal feed, offers, and quick actions
 */

import {
    GlassBackground,
    GlassCard,
    GlassFeaturedOffer,
    GlassPremiumCard,
    GlassStatsCard,
} from "@/components/ui/glassmorphism";
import { useAuth } from "@/contexts/auth-context";
import { useColors } from "@/contexts/theme-context";
import { walletService } from "@/lib/wallet-service";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
    FlatList,
    Image,
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from "react-native";

const DEMO_OFFERS = [
  {
    id: "1",
    businessName: "Pizza Palace",
    discount: "50%",
    description: "On any large pizza",
    validUntil: "Today",
  },
  {
    id: "2",
    businessName: "Hair Salon Pro",
    discount: "₹300",
    description: "Haircut coupon",
    validUntil: "Dec 31",
  },
];

const DEMO_RECOMMENDATIONS = [
  {
    id: "1",
    name: "Fresh Juice Bar",
    rating: 4.8,
    category: "Beverages",
    distance: "0.5 km",
    image: "https://via.placeholder.com/200",
    time: "15-20 mins",
  },
  {
    id: "2",
    name: "Premium Salon",
    rating: 4.6,
    category: "Beauty",
    distance: "1.2 km",
    image: "https://via.placeholder.com/200",
    time: "30 mins",
  },
  {
    id: "3",
    name: "Home Cleaning Pro",
    rating: 4.9,
    category: "Services",
    distance: "2 km",
    image: "https://via.placeholder.com/200",
    time: "On Demand",
  },
];

export default function EnhancedCustomerHome() {
  const { user, profile } = useAuth();
  const colors = useColors();
  const { width } = useWindowDimensions();

  const [recommendations, setRecommendations] = useState(DEMO_RECOMMENDATIONS);
  const [feedPosts, setFeedPosts] = useState([]);
  const [wallet, setWallet] = useState<any>(null);
  const [offers, setOffers] = useState(DEMO_OFFERS);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, [user]);

  const loadData = async () => {
    try {
      if (user?.id) {
        // Load wallet
        const userWallet = await walletService.getWallet(user.id);
        setWallet(userWallet);

        // Load recommendations
        // const recs = await aiRecommendationService.getPersonalizedRecommendations(
        //   user.id,
        //   0,
        //   0,
        //   6
        // );
        // setRecommendations(recs);

        // Load hyperlocal feed
        // const feed = await hyperlocalFeedService.getNearbyFeed(0, 0, 5, 10);
        // setFeedPosts(feed);
      }
    } catch (error) {
      console.error("Error loading home data:", error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  return (
    <GlassBackground>
      <ScrollView
        style={styles.container}
        scrollEventThrottle={16}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header with Greeting */}
        <View style={styles.headerSection}>
          <View style={styles.greetingContainer}>
            <Text style={styles.greeting}>
              Hello, {profile?.full_name || "Customer"}! 👋
            </Text>
            <Text style={styles.subGreeting}>What would you like today?</Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push("/profile")}
            style={styles.profileButton}
          >
            <Image
              source={{
                uri: profile?.avatar_url || "https://via.placeholder.com/40",
              }}
              style={styles.profileImage}
            />
          </TouchableOpacity>
        </View>

        {/* Quick Stats - Wallet & Points */}
        <View style={styles.statsContainer}>
          <GlassStatsCard
            label="Wallet Balance"
            value={`₹${wallet?.balance || 0}`}
            icon={<Ionicons name="wallet" size={24} color="#6366F1" />}
            color="#6366F1"
            change={5}
          />
          <GlassStatsCard
            label="Loyalty Points"
            value={wallet?.loyalty_points || 0}
            icon={<Ionicons name="star" size={24} color="#F59E0B" />}
            color="#F59E0B"
            change={12}
          />
        </View>

        {/* Featured Offers Carousel */}
        <View style={styles.offersSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>🎉 Hot Offers Near You</Text>
            <TouchableOpacity onPress={() => router.push("/discover")}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}>
            {offers.map((offer) => (
              <View key={offer.id} style={{ marginRight: 12, width: 320 }}>
                <GlassFeaturedOffer
                  businessName={offer.businessName}
                  discount={offer.discount}
                  description={offer.description}
                  validUntil={offer.validUntil}
                  onPress={() => router.push(`/business/${offer.id}`)}
                />
              </View>
            ))}
          </ScrollView>
        </View>

        {/* Quick Action Buttons */}
        <View style={styles.quickActionsSection}>
          <Text style={styles.sectionTitle}>Quick Actions</Text>
          <View style={styles.quickActionsGrid}>
            <TouchableOpacity
              onPress={() => router.push("/discover")}
              style={styles.quickActionCard}
            >
              <LinearGradient
                colors={["#FF6B6B", "#EE5A6F"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.qaDot}
              >
                <Ionicons name="search" size={24} color="#FFF" />
              </LinearGradient>
              <Text style={styles.qaLabel}>Discover</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push("/orders")}
              style={styles.quickActionCard}
            >
              <LinearGradient
                colors={["#4ECDC4", "#44B3AA"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.qaDot}
              >
                <Ionicons name="bag-handle" size={24} color="#FFF" />
              </LinearGradient>
              <Text style={styles.qaLabel}>Orders</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push("/booking")}
              style={styles.quickActionCard}
            >
              <LinearGradient
                colors={["#FFB366", "#FFA040"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.qaDot}
              >
                <Ionicons name="calendar" size={24} color="#FFF" />
              </LinearGradient>
              <Text style={styles.qaLabel}>Book</Text>
            </TouchableOpacity>

            <TouchableOpacity
              onPress={() => router.push("/messages")}
              style={styles.quickActionCard}
            >
              <LinearGradient
                colors={["#9B59B6", "#8E44AD"]}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 1 }}
                style={styles.qaDot}
              >
                <Ionicons name="chatbubbles" size={24} color="#FFF" />
              </LinearGradient>
              <Text style={styles.qaLabel}>Chat</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Personalized Recommendations */}
        <View style={styles.recommendationsSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>🎯 Just For You</Text>
            <TouchableOpacity onPress={() => router.push("/discover")}>
              <Text style={styles.seeAll}>See all</Text>
            </TouchableOpacity>
          </View>
          <FlatList
            scrollEnabled={false}
            data={recommendations}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <TouchableOpacity
                onPress={() => router.push(`/business/${item.id}`)}
                activeOpacity={0.8}
              >
                <GlassPremiumCard
                  image={item.image}
                  title={item.name}
                  subtitle={item.category}
                  description={`⭐ ${item.rating} • ${item.distance} • ${item.time}`}
                  badge={item.rating >= 4.8 ? "⭐ Top Rated" : "Popular"}
                  badgeColor={item.rating >= 4.8 ? "#F59E0B" : "#6366F1"}
                />
              </TouchableOpacity>
            )}
            ItemSeparatorComponent={() => <View style={{ height: 12 }} />}
          />
        </View>

        {/* Hyperlocal Feed Preview */}
        <View style={styles.feedSection}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>📰 Community Feed</Text>
            <TouchableOpacity
              onPress={() => router.push("/features/hyperlocal-feed")}
            >
              <Text style={styles.seeAll}>View all</Text>
            </TouchableOpacity>
          </View>
          {feedPosts.length > 0 ? (
            feedPosts.slice(0, 3).map((post: any) => (
              <GlassCard key={post.id} style={styles.feedCard}>
                <View style={styles.feedCardContent}>
                  <Text style={styles.feedCardAuthor}>{post.author_id}</Text>
                  <Text style={styles.feedCardText} numberOfLines={2}>
                    {post.content}
                  </Text>
                  <View style={styles.feedCardFooter}>
                    <View style={styles.feedCardStats}>
                      <Ionicons name="heart" size={16} color="#EF4444" />
                      <Text style={styles.feedCardStat}>
                        {post.likes_count}
                      </Text>
                    </View>
                    <View style={styles.feedCardStats}>
                      <Ionicons name="chatbubble" size={16} color="#6366F1" />
                      <Text style={styles.feedCardStat}>
                        {post.comments_count}
                      </Text>
                    </View>
                  </View>
                </View>
              </GlassCard>
            ))
          ) : (
            <GlassCard>
              <Text style={styles.emptyText}>
                No posts yet. Check back soon!
              </Text>
            </GlassCard>
          )}
        </View>

        {/* Bottom spacing */}
        <View style={{ height: 100 }} />
      </ScrollView>
    </GlassBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerSection: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
  },
  greetingContainer: {
    flex: 1,
  },
  greeting: {
    fontSize: 26,
    fontWeight: "700",
    color: "#1E293B",
    marginBottom: 4,
  },
  subGreeting: {
    fontSize: 14,
    color: "#64748B",
  },
  profileButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    overflow: "hidden",
    borderWidth: 2,
    borderColor: "#E2E8F0",
  },
  profileImage: {
    width: "100%",
    height: "100%",
  },
  statsContainer: {
    paddingHorizontal: 16,
    marginBottom: 24,
    gap: 12,
  },
  offersSection: {
    marginBottom: 24,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1E293B",
  },
  seeAll: {
    fontSize: 14,
    color: "#6366F1",
    fontWeight: "600",
  },
  quickActionsSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  quickActionsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    marginTop: 12,
  },
  quickActionCard: {
    width: "23%",
    alignItems: "center",
    marginBottom: 16,
  },
  qaDot: {
    width: 64,
    height: 64,
    borderRadius: 32,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 4,
  },
  qaLabel: {
    fontSize: 12,
    fontWeight: "600",
    color: "#1E293B",
    textAlign: "center",
  },
  recommendationsSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  feedSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  feedCard: {
    marginBottom: 12,
  },
  feedCardContent: {
    padding: 12,
  },
  feedCardAuthor: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1E293B",
    marginBottom: 8,
  },
  feedCardText: {
    fontSize: 14,
    color: "#475569",
    lineHeight: 20,
    marginBottom: 12,
  },
  feedCardFooter: {
    flexDirection: "row",
    gap: 16,
  },
  feedCardStats: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  feedCardStat: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "500",
  },
  emptyText: {
    textAlign: "center",
    color: "#94A3B8",
    fontSize: 14,
    paddingVertical: 16,
  },
});
