/**
 * Real-Time Delivery Tracking Screen
 * Track order delivery with live location updates
 */

import { GlassBackground, GlassCard } from "@/components/ui/glassmorphism";
import { FontAwesome, Ionicons } from "@expo/vector-icons";
import { useRoute } from "@react-navigation/native";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
    Animated,
    Image,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from "react-native";
import MapView, { Marker, PROVIDER_GOOGLE } from "react-native-maps";

const DEMO_DELIVERY = {
  id: "del-001",
  status: "in_transit",
  driver: {
    name: "Raj Kumar",
    rating: 4.8,
    vehicle: "Bike",
    phone: "+91 98765 43210",
    image: "https://via.placeholder.com/60",
  },
  currentLocation: {
    latitude: 28.7041,
    longitude: 77.1025,
  },
  deliveryLocation: {
    latitude: 28.6139,
    longitude: 77.209,
  },
  estimatedTime: 12,
  distance: 2.5,
  orderItems: [
    { name: "Chicken Biryani", qty: 2, price: 300 },
    { name: "Butter Naan", qty: 3, price: 50 },
    { name: "Coke", qty: 2, price: 60 },
  ],
  totalAmount: 710,
};

export default function DeliveryTrackingScreen() {
  const route = useRoute();
  const [delivery, setDelivery] = useState(DEMO_DELIVERY);
  const [mapRegion, setMapRegion] = useState({
    latitude: DEMO_DELIVERY.currentLocation.latitude,
    longitude: DEMO_DELIVERY.currentLocation.longitude,
    latitudeDelta: 0.05,
    longitudeDelta: 0.05,
  });
  const [refreshing, setRefreshing] = useState(false);
  const scaleAnim = React.useRef(new Animated.Value(1)).current;

  useEffect(() => {
    // Pulse animation for driver marker
    Animated.loop(
      Animated.sequence([
        Animated.timing(scaleAnim, {
          toValue: 1.2,
          duration: 500,
          useNativeDriver: true,
        }),
        Animated.timing(scaleAnim, {
          toValue: 1,
          duration: 500,
          useNativeDriver: true,
        }),
      ]),
    ).start();

    // Simulate live tracking
    const interval = setInterval(() => {
      setDelivery((prev) => ({
        ...prev,
        estimatedTime: Math.max(0, prev.estimatedTime - 1),
        distance: Math.max(0, prev.distance - 0.1),
      }));
    }, 5000);

    return () => clearInterval(interval);
  }, [scaleAnim]);

  const getStatusColor = (status: string) => {
    switch (status) {
      case "pick up":
        return "#3B82F6";
      case "in_transit":
        return "#8B5CF6";
      case "arriving":
        return "#F59E0B";
      case "delivered":
        return "#10B981";
      default:
        return "#6366F1";
    }
  };

  const getStatusDisplay = (status: string) => {
    switch (status) {
      case "pending":
        return "Preparing";
      case "pick_up":
        return "Picking up";
      case "in_transit":
        return "On the way";
      case "arriving":
        return "Arriving";
      case "delivered":
        return "Delivered";
      default:
        return status;
    }
  };

  return (
    <GlassBackground>
      <ScrollView style={styles.container} showsVerticalScrollIndicator={false}>
        {/* Map Section */}
        <View style={styles.mapContainer}>
          <MapView
            provider={PROVIDER_GOOGLE}
            style={styles.map}
            region={mapRegion}
            onRegionChange={setMapRegion}
          >
            {/* Delivery Location Marker */}
            <Marker
              coordinate={delivery.deliveryLocation}
              title="Delivery Location"
              pinColor="#10B981"
            >
              <View style={styles.destinationMarker}>
                <Ionicons name="location" size={20} color="#10B981" />
              </View>
            </Marker>

            {/* Driver Location Marker */}
            <Marker
              coordinate={delivery.currentLocation}
              title={delivery.driver.name}
            >
              <Animated.View
                style={[
                  styles.driverMarker,
                  { transform: [{ scale: scaleAnim }] },
                ]}
              >
                <LinearGradient
                  colors={["#6366F1", "#8B5CF6"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.driverMarkerDot}
                >
                  <FontAwesome name="motorcycle" size={16} color="#FFF" />
                </LinearGradient>
              </Animated.View>
            </Marker>
          </MapView>

          {/* Status Badge */}
          <View style={styles.statusBadge}>
            <LinearGradient
              colors={[
                getStatusColor(delivery.status),
                getStatusColor(delivery.status) + "40",
              ]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.statusGradient}
            >
              <Ionicons
                name="checkmark-circle"
                size={16}
                color={getStatusColor(delivery.status)}
              />
              <Text
                style={[
                  styles.statusText,
                  { color: getStatusColor(delivery.status) },
                ]}
              >
                {getStatusDisplay(delivery.status)}
              </Text>
            </LinearGradient>
          </View>
        </View>

        {/* ETA Section */}
        <View style={styles.etaSection}>
          <GlassCard style={styles.etaCard}>
            <View style={styles.etaContent}>
              <View style={styles.etaItem}>
                <Ionicons name="time" size={24} color="#8B5CF6" />
                <View style={styles.etaMeta}>
                  <Text style={styles.etaLabel}>Estimated Time</Text>
                  <Text style={styles.etaValue}>
                    {delivery.estimatedTime} mins
                  </Text>
                </View>
              </View>
              <View style={styles.etaDivider} />
              <View style={styles.etaItem}>
                <Ionicons name="navigate" size={24} color="#8B5CF6" />
                <View style={styles.etaMeta}>
                  <Text style={styles.etaLabel}>Distance</Text>
                  <Text style={styles.etaValue}>
                    {delivery.distance.toFixed(1)} km
                  </Text>
                </View>
              </View>
            </View>
          </GlassCard>
        </View>

        {/* Driver Info */}
        <View style={styles.driverSection}>
          <Text style={styles.sectionTitle}>Your Delivery Partner</Text>
          <GlassCard style={styles.driverCard}>
            <View style={styles.driverInfo}>
              <Image
                source={{ uri: delivery.driver.image }}
                style={styles.driverImage}
              />
              <View style={styles.driverMeta}>
                <Text style={styles.driverName}>{delivery.driver.name}</Text>
                <View style={styles.ratingContainer}>
                  <Ionicons name="star" size={16} color="#F59E0B" />
                  <Text style={styles.ratingText}>
                    {delivery.driver.rating}
                  </Text>
                </View>
                <Text style={styles.vehicleType}>
                  {delivery.driver.vehicle}
                </Text>
              </View>
              <TouchableOpacity style={styles.contactButton}>
                <Ionicons name="call" size={20} color="#6366F1" />
              </TouchableOpacity>
              <TouchableOpacity style={styles.chatButton}>
                <Ionicons name="chatbubble" size={20} color="#6366F1" />
              </TouchableOpacity>
            </View>
          </GlassCard>
        </View>

        {/* Timeline */}
        <View style={styles.timelineSection}>
          <Text style={styles.sectionTitle}>Delivery Timeline</Text>
          {[
            {
              status: "confirmed",
              label: "Order Confirmed",
              time: "2:30 PM",
              icon: "checkmark-circle",
            },
            {
              status: "preparing",
              label: "Being Prepared",
              time: "2:35 PM",
              icon: "hourglass",
            },
            {
              status: "picked",
              label: "Picked Up",
              time: "2:52 PM",
              icon: "bag-handle",
              active: true,
            },
            {
              status: "arriving",
              label: "Will Arrive Soon",
              time: "~3:05 PM",
              icon: "navigate",
            },
          ].map((item, index) => (
            <View key={index} style={styles.timelineItem}>
              <View
                style={[
                  styles.timelineIcon,
                  item.active && styles.timelineIconActive,
                ]}
              >
                <Ionicons
                  name={item.icon as any}
                  size={18}
                  color={item.active ? "#FFF" : "#94A3B8"}
                />
              </View>
              <View style={styles.timelineMeta}>
                <Text style={styles.timelineLabel}>{item.label}</Text>
                <Text style={styles.timelineTime}>{item.time}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Order Items */}
        <View style={styles.itemsSection}>
          <Text style={styles.sectionTitle}>Order Items</Text>
          {delivery.orderItems.map((item, index) => (
            <GlassCard key={index} style={styles.itemCard}>
              <View style={styles.itemContent}>
                <View>
                  <Text style={styles.itemName}>{item.name}</Text>
                  <Text style={styles.itemQty}>Qty: {item.qty}</Text>
                </View>
                <Text style={styles.itemPrice}>₹{item.price * item.qty}</Text>
              </View>
            </GlassCard>
          ))}

          {/* Total */}
          <GlassCard style={styles.totalCard}>
            <View style={styles.totalContent}>
              <Text style={styles.totalLabel}>Total Amount</Text>
              <Text style={styles.totalAmount}>₹{delivery.totalAmount}</Text>
            </View>
          </GlassCard>
        </View>

        {/* Action Buttons */}
        <View style={styles.actionsSection}>
          <TouchableOpacity style={styles.cancelButton}>
            <Text style={styles.cancelText}>Report Issue</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.shareButton}>
            <Ionicons name="share-social" size={20} color="#6366F1" />
            <Text style={styles.shareText}>Share Status</Text>
          </TouchableOpacity>
        </View>

        <View style={{ height: 40 }} />
      </ScrollView>
    </GlassBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  mapContainer: {
    height: 300,
    marginBottom: 16,
    position: "relative",
    borderRadius: 16,
    overflow: "hidden",
    marginHorizontal: 16,
    marginTop: 16,
  },
  map: {
    flex: 1,
  },
  destinationMarker: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: "#10B981",
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 3,
    borderColor: "#FFF",
  },
  driverMarker: {
    width: 44,
    height: 44,
  },
  driverMarkerDot: {
    width: 44,
    height: 44,
    borderRadius: 22,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 2,
    borderColor: "#FFF",
  },
  statusBadge: {
    position: "absolute",
    top: 16,
    right: 16,
  },
  statusGradient: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    gap: 6,
  },
  statusText: {
    fontWeight: "600",
    fontSize: 12,
  },
  etaSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  etaCard: {
    padding: 0,
    overflow: "hidden",
  },
  etaContent: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  etaItem: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  etaMeta: {
    flex: 1,
  },
  etaLabel: {
    fontSize: 12,
    color: "#64748B",
    marginBottom: 2,
  },
  etaValue: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1E293B",
  },
  etaDivider: {
    width: 1,
    height: 40,
    backgroundColor: "#E2E8F0",
    marginHorizontal: 16,
  },
  driverSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: "700",
    color: "#1E293B",
    marginBottom: 12,
  },
  driverCard: {
    padding: 12,
  },
  driverInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  driverImage: {
    width: 56,
    height: 56,
    borderRadius: 28,
  },
  driverMeta: {
    flex: 1,
  },
  driverName: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
    marginBottom: 4,
  },
  ratingContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginBottom: 4,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: "600",
    color: "#F59E0B",
  },
  vehicleType: {
    fontSize: 12,
    color: "#64748B",
  },
  contactButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F0F9FF",
    justifyContent: "center",
    alignItems: "center",
  },
  chatButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#F0FDF4",
    justifyContent: "center",
    alignItems: "center",
  },
  timelineSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  timelineItem: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    marginBottom: 16,
  },
  timelineIcon: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: "#E2E8F0",
    justifyContent: "center",
    alignItems: "center",
  },
  timelineIconActive: {
    backgroundColor: "#6366F1",
  },
  timelineMeta: {
    flex: 1,
    justifyContent: "center",
  },
  timelineLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1E293B",
    marginBottom: 2,
  },
  timelineTime: {
    fontSize: 12,
    color: "#64748B",
  },
  itemsSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  itemCard: {
    marginBottom: 8,
    padding: 12,
  },
  itemContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  itemName: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1E293B",
    marginBottom: 2,
  },
  itemQty: {
    fontSize: 12,
    color: "#64748B",
  },
  itemPrice: {
    fontSize: 14,
    fontWeight: "700",
    color: "#6366F1",
  },
  totalCard: {
    padding: 12,
    marginTop: 8,
  },
  totalContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  totalLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#64748B",
  },
  totalAmount: {
    fontSize: 20,
    fontWeight: "700",
    color: "#1E293B",
  },
  actionsSection: {
    paddingHorizontal: 16,
    marginBottom: 16,
    gap: 12,
  },
  cancelButton: {
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    borderWidth: 2,
    borderColor: "#FCA5A5",
    alignItems: "center",
  },
  cancelText: {
    color: "#DC2626",
    fontWeight: "600",
    fontSize: 14,
  },
  shareButton: {
    flexDirection: "row",
    paddingVertical: 12,
    paddingHorizontal: 16,
    borderRadius: 8,
    backgroundColor: "rgba(99, 102, 241, 0.1)",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
  },
  shareText: {
    color: "#6366F1",
    fontWeight: "600",
    fontSize: 14,
  },
});
