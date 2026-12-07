/**
 * Hyperlocal Feed Screen
 * Social feed showing nearby offers, business posts, and community discussions
 */

import { GlassBackground, GlassCard } from "@/components/ui/glassmorphism";
import { useAuth } from "@/contexts/auth-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
    FlatList,
    Image,
    RefreshControl,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from "react-native";

const DEMO_FEED_POSTS = [
  {
    id: "1",
    author: "Pizza Palace",
    avatar: "https://via.placeholder.com/40",
    content:
      "🍕 Fresh Pizza Night! 50% off on all large pizzas today. Come grab your favorite! #LocalLove",
    image: "https://via.placeholder.com/300",
    timestamp: "2 hours ago",
    likes: 234,
    comments: 45,
    liked: false,
  },
  {
    id: "2",
    author: "Hair Salon Premium",
    avatar: "https://via.placeholder.com/40",
    content:
      "New haircut style alert! Check out our latest trending styles. Limited time offer: ₹300 off!",
    image: "https://via.placeholder.com/300",
    timestamp: "4 hours ago",
    likes: 189,
    comments: 32,
    liked: false,
  },
  {
    id: "3",
    author: "Local Coffee Shop",
    avatar: "https://via.placeholder.com/40",
    content:
      "Morning special: Buy one, get one free on all espresso-based drinks! ☕ Open till 10 PM",
    timestamp: "6 hours ago",
    likes: 456,
    comments: 78,
    liked: true,
  },
];

const DEMO_OFFERS = [
  {
    id: "1",
    business: "Quick Bites Restaurant",
    discount: "40% OFF",
    description: "On minimum ₹500 order",
    expires: "Today",
    distance: "0.8 km",
  },
  {
    id: "2",
    business: "Beauty Studio",
    discount: "₹500 OFF",
    description: "On complete beauty package",
    expires: "This Week",
    distance: "1.2 km",
  },
];

export default function HyperlocalFeedScreen() {
  const { user } = useAuth();

  const [posts, setPosts] = useState(DEMO_FEED_POSTS);
  const [offers, setOffers] = useState(DEMO_OFFERS);
  const [refreshing, setRefreshing] = useState(false);
  const [activeTab, setActiveTab] = useState<"feed" | "offers" | "trending">(
    "feed",
  );
  const [searchQuery, setSearchQuery] = useState("");

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      // await hyperlocalFeedService.getNearbyFeed(0, 0, 5, 20);
    } catch (error) {
      console.error("Error loading feed:", error);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const toggleLike = (postId: string) => {
    setPosts(
      posts.map((post) =>
        post.id === postId
          ? {
              ...post,
              liked: !post.liked,
              likes: post.liked ? post.likes - 1 : post.likes + 1,
            }
          : post,
      ),
    );
  };

  const renderFeedPost = ({ item }: { item: any }) => (
    <GlassCard style={styles.postCard}>
      <View style={styles.postHeader}>
        <Image source={{ uri: item.avatar }} style={styles.postAvatar} />
        <View style={styles.postMeta}>
          <Text style={styles.postAuthor}>{item.author}</Text>
          <Text style={styles.postTime}>{item.timestamp}</Text>
        </View>
        <TouchableOpacity>
          <Ionicons name="ellipsis-vertical" size={20} color="#64748B" />
        </TouchableOpacity>
      </View>

      <Text style={styles.postContent}>{item.content}</Text>

      {item.image && (
        <Image source={{ uri: item.image }} style={styles.postImage} />
      )}

      <View style={styles.postStats}>
        <View style={styles.statItem}>
          <Ionicons name="heart" size={16} color="#EF4444" />
          <Text style={styles.statText}>{item.likes}</Text>
        </View>
        <View style={styles.statItem}>
          <Ionicons name="chatbubble" size={16} color="#6366F1" />
          <Text style={styles.statText}>{item.comments}</Text>
        </View>
        <View style={styles.statItem}>
          <Ionicons name="share-social" size={16} color="#64748B" />
        </View>
      </View>

      <View style={styles.postActions}>
        <TouchableOpacity
          onPress={() => toggleLike(item.id)}
          style={styles.actionButton}
        >
          <Ionicons
            name={item.liked ? "heart" : "heart-outline"}
            size={20}
            color={item.liked ? "#EF4444" : "#64748B"}
          />
          <Text style={styles.actionText}>Like</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton}>
          <Ionicons name="chatbubble-outline" size={20} color="#64748B" />
          <Text style={styles.actionText}>Comment</Text>
        </TouchableOpacity>
        <TouchableOpacity style={styles.actionButton}>
          <Ionicons name="share-social-outline" size={20} color="#64748B" />
          <Text style={styles.actionText}>Share</Text>
        </TouchableOpacity>
      </View>
    </GlassCard>
  );

  const renderOffer = ({ item }: { item: any }) => (
    <TouchableOpacity activeOpacity={0.8} style={styles.offerCard}>
      <LinearGradient
        colors={["#6366F1", "#8B5CF6"]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={styles.offerGradient}
      >
        <View style={styles.offerHeader}>
          <View>
            <Text style={styles.offerBusiness}>{item.business}</Text>
            <Text style={styles.offerDiscount}>{item.discount}</Text>
          </View>
          <Text style={styles.offerDistance}>{item.distance}</Text>
        </View>
        <Text style={styles.offerDescription}>{item.description}</Text>
        <View style={styles.offerFooter}>
          <Text style={styles.offerExpiry}>Valid: {item.expires}</Text>
          <TouchableOpacity style={styles.claimButton}>
            <Text style={styles.claimText}>Claim</Text>
          </TouchableOpacity>
        </View>
      </LinearGradient>
    </TouchableOpacity>
  );

  return (
    <GlassBackground>
      <View style={styles.container}>
        {/* Search Bar */}
        <View style={styles.searchContainer}>
          <Ionicons name="search" size={20} color="#64748B" />
          <TextInput
            placeholder="Search offers, businesses..."
            style={styles.searchInput}
            value={searchQuery}
            onChangeText={setSearchQuery}
            placeholderTextColor="#94A3B8"
          />
        </View>

        {/* Tab Navigation */}
        <View style={styles.tabBar}>
          {["feed", "offers", "trending"].map((tab) => (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab as any)}
              style={[styles.tab, activeTab === tab && styles.tabActive]}
            >
              <Text
                style={[
                  styles.tabLabel,
                  activeTab === tab && styles.tabLabelActive,
                ]}
              >
                {tab === "feed"
                  ? "📰 Feed"
                  : tab === "offers"
                    ? "🎉 Offers"
                    : "🔥 Trending"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Content */}
        <FlatList
          ListEmptyComponent={
            <View style={styles.emptyContainer}>
              <Ionicons name="mail" size={48} color="#CBD5E1" />
              <Text style={styles.emptyText}>No posts yet</Text>
            </View>
          }
          data={
            activeTab === "feed"
              ? posts
              : activeTab === "offers"
                ? offers
                : posts.slice(0, 2)
          }
          renderItem={activeTab === "offers" ? renderOffer : renderFeedPost}
          keyExtractor={(item) => item.id}
          refreshControl={
            <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
          }
          contentContainerStyle={styles.listContent}
          scrollEnabled={true}
        />
      </View>
    </GlassBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  searchContainer: {
    flexDirection: "row",
    alignItems: "center",
    marginHorizontal: 16,
    marginVertical: 12,
    paddingHorizontal: 12,
    paddingVertical: 10,
    backgroundColor: "rgba(255, 255, 255, 0.7)",
    borderRadius: 12,
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 14,
    color: "#1E293B",
  },
  tabBar: {
    flexDirection: "row",
    marginHorizontal: 16,
    marginVertical: 12,
    gap: 8,
  },
  tab: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "rgba(255, 255, 255, 0.5)",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  tabActive: {
    backgroundColor: "#6366F1",
    borderColor: "#6366F1",
  },
  tabLabel: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  tabLabelActive: {
    color: "#FFF",
  },
  listContent: {
    paddingHorizontal: 16,
    paddingBottom: 20,
  },
  postCard: {
    marginBottom: 12,
  },
  postHeader: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(226, 232, 240, 0.5)",
  },
  postAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    marginRight: 10,
  },
  postMeta: {
    flex: 1,
  },
  postAuthor: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1E293B",
  },
  postTime: {
    fontSize: 12,
    color: "#94A3B8",
    marginTop: 2,
  },
  postContent: {
    fontSize: 14,
    color: "#475569",
    lineHeight: 20,
    marginBottom: 12,
  },
  postImage: {
    width: "100%",
    height: 200,
    borderRadius: 12,
    marginBottom: 12,
  },
  postStats: {
    flexDirection: "row",
    gap: 16,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: "rgba(226, 232, 240, 0.5)",
    marginBottom: 12,
  },
  statItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statText: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "500",
  },
  postActions: {
    flexDirection: "row",
    justifyContent: "space-around",
  },
  actionButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
  },
  actionText: {
    fontSize: 12,
    color: "#64748B",
    fontWeight: "500",
  },
  offerCard: {
    marginBottom: 12,
    borderRadius: 12,
    overflow: "hidden",
  },
  offerGradient: {
    padding: 16,
  },
  offerHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 12,
  },
  offerBusiness: {
    color: "#FFFFFF",
    fontSize: 12,
    opacity: 0.9,
    marginBottom: 4,
  },
  offerDiscount: {
    color: "#FFFFFF",
    fontSize: 24,
    fontWeight: "700",
  },
  offerDistance: {
    color: "#FFFFFF",
    fontSize: 12,
    opacity: 0.8,
  },
  offerDescription: {
    color: "#FFFFFF",
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 12,
    opacity: 0.9,
  },
  offerFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  offerExpiry: {
    color: "#FFFFFF",
    fontSize: 11,
    opacity: 0.7,
  },
  claimButton: {
    backgroundColor: "rgba(255, 255, 255, 0.3)",
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.5)",
  },
  claimText: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyText: {
    marginTop: 12,
    fontSize: 16,
    color: "#94A3B8",
  },
});
