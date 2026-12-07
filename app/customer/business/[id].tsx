/**
 * TownTap - Business Detail Profile
 * Premium profile view for customers to view business details and book services
 */

import { supabase } from "@/lib/supabase";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router, useLocalSearchParams } from "expo-router";
import { MotiView } from "moti";
import React, { useEffect, useState } from "react";
import {
    ActivityIndicator,
    Dimensions,
    Image,
    SafeAreaView,
    ScrollView,
    StatusBar,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";

const { width } = Dimensions.get("window");

const Colors = {
  primary: "#6366F1",
  secondary: "#8B5CF6",
  accent: "#EC4899",
  text: "#1F2937",
  textSecondary: "#6B7280",
  background: "#F9FAFB",
  white: "#FFFFFF",
  card: "#FFFFFF",
  success: "#10B981",
};

export default function BusinessDetailScreen() {
  const { id } = useLocalSearchParams();
  const [loading, setLoading] = useState(true);
  const [business, setBusiness] = useState<any>(null);
  const [services, setServices] = useState<any[]>([]);

  useEffect(() => {
    if (id) {
      loadBusinessData();
    }
  }, [id]);

  const loadBusinessData = async () => {
    try {
      setLoading(true);

      // 1. Fetch Business
      const { data: biz, error: bizError } = await supabase
        .from("businesses")
        .select("*, categories(name)")
        .eq("id", id)
        .single();

      if (bizError) throw bizError;
      setBusiness(biz);

      // 2. Fetch Services
      const { data: svcs, error: svcsError } = await supabase
        .from("services")
        .select("*")
        .eq("business_id", id)
        .eq("is_active", true);

      if (svcsError) throw svcsError;
      setServices(svcs || []);
    } catch (error) {
      console.error("Error loading business detail:", error);
    } finally {
      setLoading(false);
    }
  };

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
      </View>
    );
  }

  if (!business) {
    return (
      <View style={styles.errorContainer}>
        <Text style={styles.errorText}>Business not found</Text>
        <TouchableOpacity onPress={() => router.back()}>
          <Text style={styles.backLink}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
      >
        {/* Hero Section */}
        <View style={styles.hero}>
          <Image
            source={{
              uri:
                business.cover_image_url ||
                "https://images.unsplash.com/photo-1521737711867-e3b97375f902?q=80&w=1000",
            }}
            style={styles.coverImage}
          />
          <LinearGradient
            colors={["rgba(0,0,0,0.6)", "transparent"]}
            style={styles.heroOverlay}
          />
          <SafeAreaView style={styles.headerRow}>
            <TouchableOpacity
              style={styles.roundBtn}
              onPress={() => router.back()}
            >
              <Ionicons name="arrow-back" size={24} color={Colors.text} />
            </TouchableOpacity>
            <TouchableOpacity style={styles.roundBtn}>
              <Ionicons name="heart-outline" size={24} color={Colors.text} />
            </TouchableOpacity>
          </SafeAreaView>
        </View>

        {/* Business Info Card */}
        <MotiView
          from={{ translateY: 50, opacity: 0 }}
          animate={{ translateY: 0, opacity: 1 }}
          style={styles.infoCard}
        >
          <View style={styles.mainInfo}>
            <View style={styles.titleRow}>
              <Text style={styles.businessName}>{business.name}</Text>
              {business.is_verified && (
                <Ionicons
                  name="checkmark-circle"
                  size={24}
                  color={Colors.primary}
                />
              )}
            </View>
            <Text style={styles.categoryName}>
              {business.categories?.name || "Service Provider"}
            </Text>

            <View style={styles.statsRow}>
              <View style={styles.statItem}>
                <Ionicons name="star" size={16} color={Colors.accent} />
                <Text style={styles.statText}>
                  {business.rating?.toFixed(1) || "0.0"}
                </Text>
                <Text style={styles.statSubText}>
                  ({business.review_count || 0} reviews)
                </Text>
              </View>
              <View style={styles.divider} />
              <View style={styles.statItem}>
                <Ionicons
                  name="location-outline"
                  size={16}
                  color={Colors.primary}
                />
                <Text style={styles.statText}>{business.city || "Local"}</Text>
              </View>
            </View>
          </View>

          <View style={styles.descriptionSection}>
            <Text style={styles.sectionTitle}>About</Text>
            <Text style={styles.descriptionText}>
              {business.description ||
                "Professional service provider dedicated to quality and customer satisfaction."}
            </Text>
          </View>
        </MotiView>

        {/* Services List */}
        <View style={styles.servicesSection}>
          <Text style={styles.sectionTitle}>Services</Text>
          {services.length > 0 ? (
            services.map((service, index) => (
              <MotiView
                key={service.id}
                from={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 100 }}
                style={styles.serviceItem}
              >
                <View style={styles.serviceInfo}>
                  <Text style={styles.serviceTitle}>{service.name}</Text>
                  <Text style={styles.serviceDuration}>
                    {service.duration_minutes} min
                  </Text>
                  {service.description && (
                    <Text style={styles.serviceDesc} numberOfLines={1}>
                      {service.description}
                    </Text>
                  )}
                </View>
                <View style={styles.serviceAction}>
                  <Text style={styles.servicePrice}>${service.price}</Text>
                  <TouchableOpacity
                    style={styles.bookBtn}
                    onPress={() =>
                      router.push({
                        pathname: "/customer/booking/details",
                        params: {
                          businessId: business.id,
                          serviceId: service.id,
                        },
                      })
                    }
                  >
                    <Text style={styles.bookBtnText}>Book</Text>
                  </TouchableOpacity>
                </View>
              </MotiView>
            ))
          ) : (
            <View style={styles.emptyServices}>
              <Text style={styles.emptyText}>No services listed yet.</Text>
            </View>
          )}
        </View>

        {/* Footer info */}
        <View style={styles.footer}>
          <Text style={styles.sectionTitle}>Location & Hours</Text>
          <View style={styles.locationInfo}>
            <Ionicons
              name="map-outline"
              size={20}
              color={Colors.textSecondary}
            />
            <Text style={styles.addressText}>
              {business.address || "Address not listed"}
            </Text>
          </View>
          <TouchableOpacity style={styles.directionBtn}>
            <Text style={styles.directionBtnText}>Get Directions</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  loadingContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  errorContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  errorText: {
    fontSize: 18,
    color: Colors.textSecondary,
  },
  backLink: {
    color: Colors.primary,
    marginTop: 12,
    fontWeight: "bold",
  },
  scrollContent: {
    paddingBottom: 40,
  },
  hero: {
    height: 300,
    width: "100%",
  },
  coverImage: {
    width: "100%",
    height: "100%",
  },
  heroOverlay: {
    ...StyleSheet.absoluteFillObject,
  },
  headerRow: {
    position: "absolute",
    top: 40,
    left: 20,
    right: 20,
    flexDirection: "row",
    justifyContent: "space-between",
  },
  roundBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.9)",
    justifyContent: "center",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 5,
    elevation: 2,
  },
  infoCard: {
    marginTop: -40,
    marginHorizontal: 20,
    backgroundColor: Colors.white,
    borderRadius: 24,
    padding: 24,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 8,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  businessName: {
    fontSize: 26,
    fontWeight: "bold",
    color: Colors.text,
  },
  categoryName: {
    fontSize: 14,
    color: Colors.primary,
    fontWeight: "600",
    marginTop: 4,
  },
  mainInfo: {
    width: "100%",
  },
  statsRow: {
    flexDirection: "row",
    alignItems: "center",
    marginTop: 16,
    gap: 16,
  },
  statItem: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  statText: {
    fontSize: 15,
    fontWeight: "bold",
    color: Colors.text,
  },
  statSubText: {
    fontSize: 13,
    color: Colors.textSecondary,
  },
  divider: {
    width: 1,
    height: 20,
    backgroundColor: "#E5E7EB",
  },
  descriptionSection: {
    marginTop: 24,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: Colors.text,
    marginBottom: 12,
  },
  descriptionText: {
    fontSize: 15,
    color: Colors.textSecondary,
    lineHeight: 22,
  },
  servicesSection: {
    marginTop: 32,
    paddingHorizontal: 20,
  },
  serviceItem: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  serviceInfo: {
    flex: 1,
    marginRight: 10,
  },
  serviceTitle: {
    fontSize: 16,
    fontWeight: "bold",
    color: Colors.text,
  },
  serviceDuration: {
    fontSize: 12,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  serviceDesc: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 4,
  },
  serviceAction: {
    alignItems: "flex-end",
  },
  servicePrice: {
    fontSize: 18,
    fontWeight: "bold",
    color: Colors.text,
    marginBottom: 8,
  },
  bookBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 12,
  },
  bookBtnText: {
    color: Colors.white,
    fontWeight: "bold",
    fontSize: 13,
  },
  emptyServices: {
    padding: 20,
    alignItems: "center",
    backgroundColor: "rgba(0,0,0,0.02)",
    borderRadius: 20,
  },
  emptyText: {
    color: Colors.textSecondary,
    fontStyle: "italic",
  },
  footer: {
    marginTop: 32,
    paddingHorizontal: 24,
  },
  locationInfo: {
    flexDirection: "row",
    gap: 10,
    marginBottom: 16,
  },
  addressText: {
    flex: 1,
    fontSize: 14,
    color: Colors.textSecondary,
    lineHeight: 20,
  },
  directionBtn: {
    borderWidth: 1,
    borderColor: Colors.primary,
    paddingVertical: 12,
    borderRadius: 16,
    alignItems: "center",
  },
  directionBtnText: {
    color: Colors.primary,
    fontWeight: "bold",
  },
});
