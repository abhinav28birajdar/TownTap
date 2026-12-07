/**
 * TownTap - Customer Home (Tab Home)
 * Main home screen for customers with Premium UI and real data
 */

import { BusinessCard } from '@/components/ui/business-card';
import { useAuth } from '@/contexts/auth-context';
import { useHomeData } from '@/hooks/use-home-data';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { MotiView } from 'moti';
import React, { useState } from 'react';
import {
  ActivityIndicator,
  Dimensions,
  RefreshControl,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View
} from 'react-native';

const { width } = Dimensions.get('window');

const Colors = {
  primary: '#6366F1', // Indigo
  secondary: '#8B5CF6', // Purple
  accent: '#EC4899', // Pink
  success: '#10B981',
  warning: '#F59E0B',
  error: '#EF4444',
  text: '#1F2937',
  textSecondary: '#6B7280',
  background: '#F9FAFB',
  white: '#FFFFFF',
  card: '#FFFFFF',
};

export default function CustomerHome() {
  const { profile } = useAuth();
  const { categories, featuredBusinesses, nearbyBusinesses, loading, refresh } = useHomeData();
  const [searchQuery, setSearchQuery] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const handleSearch = () => {
    if (searchQuery.trim()) {
      router.push(`/customer/search?q=${encodeURIComponent(searchQuery)}`);
    } else {
      router.push('/customer/search');
    }
  };

  const CategoryItem = ({ item, index }: { item: any; index: number }) => (
    <MotiView
      from={{ opacity: 0, translateY: 20 }}
      animate={{ opacity: 1, translateY: 0 }}
      transition={{ delay: 100 + (index * 50) }}
      key={item.id || index}
      style={styles.categoryItem}
    >
      <TouchableOpacity
        style={styles.categoryButton}
        onPress={() => router.push(`/customer/categories/${item.id}`)}
      >
        <LinearGradient
          colors={['#F3F4F6', '#E5E7EB']}
          style={styles.categoryIcon}
        >
          <Ionicons name={(item.icon || 'grid-outline') as any} size={24} color={Colors.primary} />
        </LinearGradient>
        <Text style={styles.categoryName} numberOfLines={1}>{item.name}</Text>
      </TouchableOpacity>
    </MotiView>
  );

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Tailoring your experience...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={Colors.primary} />
        }
      >
        {/* Premium Header */}
        <LinearGradient
          colors={[Colors.primary, Colors.secondary]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={styles.header}
        >
          <View style={styles.headerTop}>
            <View>
              <Text style={styles.greetingText}>Welcome back,</Text>
              <Text style={styles.userNameText}>{profile?.full_name || 'Guest'}</Text>
            </View>
            <TouchableOpacity
              style={styles.notificationBtn}
              onPress={() => router.push('/customer/notifications')}
            >
              <Ionicons name="notifications-outline" size={24} color={Colors.white} />
              <View style={styles.notificationDot} />
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.locationContainer}
            onPress={() => router.push('/customer/location')}
          >
            <Ionicons name="location" size={16} color="rgba(255,255,255,0.8)" />
            <Text style={styles.locationText} numberOfLines={1}>
              {profile?.address || 'Set your location for best results'}
            </Text>
            <Ionicons name="chevron-down" size={14} color="rgba(255,255,255,0.8)" />
          </TouchableOpacity>
        </LinearGradient>

        {/* Floating Search Bar */}
        <View style={styles.searchWrapper}>
          <MotiView
            from={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            transition={{ type: 'spring', damping: 15 }}
            style={styles.searchContainer}
          >
            <Ionicons name="search" size={20} color={Colors.textSecondary} style={styles.searchIcon} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search for any service..."
              placeholderTextColor={Colors.textSecondary}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearch}
            />
            <TouchableOpacity style={styles.filterBtn} onPress={() => router.push('/customer/search/filters')}>
              <Ionicons name="options-outline" size={20} color={Colors.primary} />
            </TouchableOpacity>
          </MotiView>
        </View>

        {/* AI Recommendations Banner (Simulated) */}
        <MotiView
          from={{ opacity: 0, translateX: -20 }}
          animate={{ opacity: 1, translateX: 0 }}
          style={styles.aiBanner}
        >
          <LinearGradient
            colors={[Colors.accent, '#A855F7']}
            style={styles.aiBannerGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
          >
            <View style={styles.aiBannerTextContainer}>
              <Text style={styles.aiBannerTitle}>Smart Recommendations</Text>
              <Text style={styles.aiBannerSub}>AI curated services just for you</Text>
            </View>
            <TouchableOpacity
              style={styles.aiBannerBtn}
              onPress={() => router.push('/customer/ai-assistant/recommendations')}
            >
              <Text style={styles.aiBannerBtnText}>Explore</Text>
            </TouchableOpacity>
          </LinearGradient>
        </MotiView>

        {/* Categories Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Quick Categories</Text>
            <TouchableOpacity onPress={() => router.push('/customer/categories')}>
              <Text style={styles.seeAllText}>See All</Text>
            </TouchableOpacity>
          </View>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.categoriesScroll}
          >
            {categories.length > 0 ? (
              categories.map((cat, index) => (
                <CategoryItem key={cat.id} item={cat} index={index} />
              ))
            ) : (
              // Fallback static categories if DB is empty
              ['Beauty', 'Home', 'Health', 'Auto', 'Events', 'Tech'].map((name, index) => (
                <CategoryItem key={index} item={{ name, icon: 'sparkles' }} index={index} />
              ))
            )}
          </ScrollView>
        </View>

        {/* Featured Section */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Featured Experts</Text>
            <TouchableOpacity onPress={() => router.push('/customer/explore')}>
              <Text style={styles.seeAllText}>View All</Text>
            </TouchableOpacity>
          </View>
          {featuredBusinesses.length > 0 ? (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={styles.featuredScroll}
            >
              {featuredBusinesses.map((biz) => (
                <BusinessCard
                  key={biz.id}
                  business={biz as any}
                  variant="featured"
                  onPress={() => router.push(`/customer/business/${biz.id}`)}
                  style={styles.featuredCard}
                />
              ))}
            </ScrollView>
          ) : (
            <View style={styles.emptyFeatured}>
              <Text style={styles.emptyText}>Discovering top-rated services...</Text>
            </View>
          )}
        </View>

        {/* Nearby / Trending Section */}
        <View style={[styles.section, { marginBottom: 40 }]}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Trending Services</Text>
          </View>
          <View style={styles.verticalList}>
            {nearbyBusinesses.length > 0 ? (
              nearbyBusinesses.map((biz) => (
                <BusinessCard
                  key={biz.id}
                  business={biz as any}
                  onPress={() => router.push(`/customer/business/${biz.id}`)}
                />
              ))
            ) : (
              <ActivityIndicator color={Colors.primary} style={{ marginTop: 20 }} />
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: Colors.white,
  },
  loadingText: {
    marginTop: 12,
    color: Colors.textSecondary,
    fontSize: 14,
  },
  header: {
    paddingTop: 20,
    paddingBottom: 50,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 30,
    borderBottomRightRadius: 30,
  },
  headerTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 20,
  },
  greetingText: {
    fontSize: 14,
    color: 'rgba(255,255,255,0.8)',
    fontWeight: '500',
  },
  userNameText: {
    fontSize: 24,
    color: Colors.white,
    fontWeight: 'bold',
  },
  notificationBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: 'rgba(255,255,255,0.2)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  notificationDot: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: Colors.accent,
    borderWidth: 2,
    borderColor: Colors.primary,
  },
  locationContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  locationText: {
    color: 'rgba(255,255,255,0.9)',
    fontSize: 13,
    maxWidth: '80%',
  },
  searchWrapper: {
    marginTop: -25,
    paddingHorizontal: 20,
    backgroundColor: 'transparent',
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.white,
    borderRadius: 16,
    height: 56,
    paddingHorizontal: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 10,
    elevation: 5,
  },
  searchIcon: {
    marginRight: 12,
  },
  searchInput: {
    flex: 1,
    fontSize: 16,
    color: Colors.text,
  },
  filterBtn: {
    padding: 8,
  },
  aiBanner: {
    marginHorizontal: 20,
    marginTop: 24,
    borderRadius: 20,
    overflow: 'hidden',
  },
  aiBannerGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    padding: 20,
  },
  aiBannerTextContainer: {
    flex: 1,
  },
  aiBannerTitle: {
    color: Colors.white,
    fontSize: 18,
    fontWeight: 'bold',
  },
  aiBannerSub: {
    color: 'rgba(255,255,255,0.8)',
    fontSize: 12,
    marginTop: 2,
  },
  aiBannerBtn: {
    backgroundColor: Colors.white,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  aiBannerBtnText: {
    color: Colors.accent,
    fontWeight: 'bold',
    fontSize: 14,
  },
  section: {
    marginTop: 32,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 20,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 19,
    fontWeight: 'bold',
    color: Colors.text,
  },
  seeAllText: {
    color: Colors.primary,
    fontWeight: '600',
    fontSize: 14,
  },
  categoriesScroll: {
    paddingLeft: 20,
    paddingRight: 10,
  },
  categoryItem: {
    marginRight: 16,
    alignItems: 'center',
    width: 80,
  },
  categoryButton: {
    alignItems: 'center',
  },
  categoryIcon: {
    width: 64,
    height: 64,
    borderRadius: 20,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  categoryName: {
    fontSize: 13,
    fontWeight: '500',
    color: Colors.text,
  },
  featuredScroll: {
    paddingLeft: 20,
    paddingRight: 10,
  },
  featuredCard: {
    width: width * 0.75,
    marginRight: 16,
  },
  verticalList: {
    paddingHorizontal: 20,
  },
  emptyFeatured: {
    padding: 20,
    alignItems: 'center',
  },
  emptyText: {
    color: Colors.textSecondary,
    fontStyle: 'italic',
  },
});
