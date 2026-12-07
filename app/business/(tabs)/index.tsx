/**
 * TownTap - Business Dashboard (Tab Home)
 * Main dashboard for business owners with Premium UI
 */

import { useAuth } from "@/contexts/auth-context";
import { useBusinessData } from "@/hooks/use-business-data";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import { MotiView } from "moti";
import React, { useState } from "react";
import {
    ActivityIndicator,
    Dimensions,
    RefreshControl,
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
  primary: "#2563EB", // Blue
  secondary: "#10B981", // Green
  accent: "#F59E0B", // Amber
  indigo: "#4F46E5",
  violet: "#7C3AED",
  text: "#111827",
  textSecondary: "#6B7280",
  white: "#FFFFFF",
  background: "#F9FAFB",
  card: "#FFFFFF",
};

export default function BusinessDashboard() {
  const { profile } = useAuth();
  const { business, stats, recentBookings, loading, refresh } =
    useBusinessData();
  const [refreshing, setRefreshing] = useState(false);

  const onRefresh = async () => {
    setRefreshing(true);
    await refresh();
    setRefreshing(false);
  };

  const StatCard = ({ title, value, icon, colors, index }: any) => (
    <MotiView
      from={{ opacity: 0, scale: 0.9 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ delay: index * 100 }}
      style={styles.statCard}
    >
      <LinearGradient
        colors={colors}
        style={styles.statGradient}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
      >
        <View style={styles.statIconContainer}>
          <Ionicons name={icon} size={20} color={Colors.white} />
        </View>
        <Text style={styles.statValue}>{value}</Text>
        <Text style={styles.statTitle}>{title}</Text>
      </LinearGradient>
    </MotiView>
  );

  const BookingItem = ({ booking, index }: any) => (
    <MotiView
      from={{ opacity: 0, translateX: -20 }}
      animate={{ opacity: 1, translateX: 0 }}
      transition={{ delay: 400 + index * 100 }}
      style={styles.bookingCard}
    >
      <View style={styles.bookingHeader}>
        <View style={styles.customerAvatarPlaceholder}>
          <Text style={styles.avatarText}>
            {(booking.profiles?.full_name || "C")[0]}
          </Text>
        </View>
        <View style={styles.bookingMainInfo}>
          <Text style={styles.customerName}>
            {booking.profiles?.full_name || "Customer"}
          </Text>
          <Text style={styles.serviceName}>
            {booking.services?.name || "General Service"}
          </Text>
        </View>
        <View
          style={[
            styles.statusBadge,
            { backgroundColor: getStatusColor(booking.status) },
          ]}
        >
          <Text style={styles.statusText}>{booking.status}</Text>
        </View>
      </View>
      <View style={styles.bookingFooter}>
        <View style={styles.timeInfo}>
          <Ionicons
            name="time-outline"
            size={14}
            color={Colors.textSecondary}
          />
          <Text style={styles.timeText}>
            {new Date(booking.scheduled_at).toLocaleTimeString([], {
              hour: "2-digit",
              minute: "2-digit",
            })}
          </Text>
        </View>
        <TouchableOpacity
          style={styles.manageBtn}
          onPress={() => router.push(`/business/bookings/${booking.id}`)}
        >
          <Text style={styles.manageBtnText}>Manage</Text>
        </TouchableOpacity>
      </View>
    </MotiView>
  );

  const getStatusColor = (status: string) => {
    switch (status) {
      case "confirmed":
        return "#D1FAE5";
      case "pending":
        return "#FEF3C7";
      default:
        return "#E5E7EB";
    }
  };

  if (loading && !refreshing) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={Colors.primary} />
        <Text style={styles.loadingText}>Syncing your business...</Text>
      </View>
    );
  }

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="light-content" />
      <ScrollView
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.white}
          />
        }
      >
        {/* Dashboard Header */}
        <LinearGradient
          colors={[Colors.indigo, Colors.violet]}
          style={styles.header}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
        >
          <View style={styles.headerTop}>
            <View>
              <Text style={styles.greetingText}>Dashboard</Text>
              <Text style={styles.businessTitle}>
                {business?.name || profile?.full_name || "Your Business"}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.notificationBtn}
              onPress={() => router.push("/business/notifications")}
            >
              <Ionicons
                name="notifications-outline"
                size={24}
                color={Colors.white}
              />
            </TouchableOpacity>
          </View>

          {/* Key Metrics Row */}
          <View style={styles.metricsRow}>
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>{stats.todayBookings}</Text>
              <Text style={styles.metricLabel}>Today</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>${stats.totalRevenue}</Text>
              <Text style={styles.metricLabel}>Revenue</Text>
            </View>
            <View style={styles.metricDivider} />
            <View style={styles.metricItem}>
              <Text style={styles.metricValue}>{stats.avgRating}</Text>
              <Text style={styles.metricLabel}>Rating</Text>
            </View>
          </View>
        </LinearGradient>

        <View style={styles.content}>
          {/* Quick Actions */}
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Business Tools</Text>
            <View style={styles.toolsGrid}>
              <ToolItem
                title="Add Service"
                icon="add-circle"
                color={Colors.primary}
                onPress={() => router.push("/business/services/add")}
              />
              <ToolItem
                title="Calendar"
                icon="calendar"
                color={Colors.secondary}
                onPress={() => router.push("/business/(tabs)/bookings")}
              />
              <ToolItem
                title="Analytics"
                icon="bar-chart"
                color={Colors.accent}
                onPress={() => router.push("/business/(tabs)/analytics")}
              />
              <ToolItem
                title="Settings"
                icon="settings"
                color={Colors.textSecondary}
                onPress={() => router.push("/business/settings")}
              />
            </View>
          </View>

          {/* Recent Bookings Section */}
          <View style={styles.section}>
            <View style={styles.sectionHeader}>
              <Text style={styles.sectionTitle}>Upcoming Appointments</Text>
              <TouchableOpacity
                onPress={() => router.push("/business/(tabs)/bookings")}
              >
                <Text style={styles.seeAllText}>See All</Text>
              </TouchableOpacity>
            </View>

            {recentBookings.length > 0 ? (
              recentBookings.map((booking, index) => (
                <BookingItem key={booking.id} booking={booking} index={index} />
              ))
            ) : (
              <View style={styles.emptyState}>
                <Ionicons
                  name="calendar-outline"
                  size={48}
                  color={Colors.textSecondary}
                />
                <Text style={styles.emptyText}>No upcoming bookings</Text>
                <TouchableOpacity
                  style={styles.addBookingBtn}
                  onPress={() => router.push("/business/bookings/add-manual")}
                >
                  <Text style={styles.addBookingBtnText}>
                    Add Manual Booking
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const ToolItem = ({ title, icon, color, onPress }: any) => (
  <TouchableOpacity style={styles.toolItem} onPress={onPress}>
    <View style={[styles.toolIconContainer, { backgroundColor: color + "15" }]}>
      <Ionicons name={icon as any} size={28} color={color} />
    </View>
    <Text style={styles.toolTitle}>{title}</Text>
  </TouchableOpacity>
);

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
  loadingText: {
    marginTop: 12,
    color: Colors.textSecondary,
  },
  header: {
    paddingTop: 20,
    paddingBottom: 40,
    paddingHorizontal: 20,
    borderBottomLeftRadius: 32,
    borderBottomRightRadius: 32,
  },
  headerTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 30,
  },
  greetingText: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 14,
    fontWeight: "500",
  },
  businessTitle: {
    color: Colors.white,
    fontSize: 24,
    fontWeight: "bold",
  },
  notificationBtn: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(255,255,255,0.15)",
    justifyContent: "center",
    alignItems: "center",
  },
  metricsRow: {
    flexDirection: "row",
    backgroundColor: "rgba(255,255,255,0.15)",
    borderRadius: 20,
    paddingVertical: 20,
    justifyContent: "space-around",
    alignItems: "center",
  },
  metricItem: {
    alignItems: "center",
    flex: 1,
  },
  metricValue: {
    color: Colors.white,
    fontSize: 20,
    fontWeight: "bold",
  },
  metricLabel: {
    color: "rgba(255,255,255,0.7)",
    fontSize: 12,
    marginTop: 4,
  },
  metricDivider: {
    width: 1,
    height: 30,
    backgroundColor: "rgba(255,255,255,0.2)",
  },
  content: {
    paddingHorizontal: 20,
    paddingTop: 30,
  },
  section: {
    marginBottom: 30,
  },
  sectionHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "bold",
    color: Colors.text,
  },
  seeAllText: {
    color: Colors.primary,
    fontWeight: "600",
  },
  toolsGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
  },
  toolItem: {
    width: (width - 60) / 4,
    alignItems: "center",
  },
  toolIconContainer: {
    width: 56,
    height: 56,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  toolTitle: {
    fontSize: 11,
    color: Colors.text,
    textAlign: "center",
    fontWeight: "500",
  },
  bookingCard: {
    backgroundColor: Colors.white,
    borderRadius: 20,
    padding: 16,
    marginBottom: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 3,
  },
  bookingHeader: {
    flexDirection: "row",
    alignItems: "center",
  },
  customerAvatarPlaceholder: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: Colors.indigo + "20",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  avatarText: {
    color: Colors.indigo,
    fontWeight: "bold",
    fontSize: 18,
  },
  bookingMainInfo: {
    flex: 1,
  },
  customerName: {
    fontSize: 16,
    fontWeight: "bold",
    color: Colors.text,
  },
  serviceName: {
    fontSize: 13,
    color: Colors.textSecondary,
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  statusText: {
    fontSize: 11,
    fontWeight: "bold",
    color: Colors.text,
    textTransform: "capitalize",
  },
  bookingFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 16,
    paddingTop: 16,
    borderTopWidth: 1,
    borderTopColor: "#F3F4F6",
  },
  timeInfo: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
  },
  timeText: {
    fontSize: 13,
    color: Colors.textSecondary,
    fontWeight: "500",
  },
  manageBtn: {
    backgroundColor: Colors.background,
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 12,
  },
  manageBtnText: {
    color: Colors.text,
    fontSize: 12,
    fontWeight: "bold",
  },
  emptyState: {
    alignItems: "center",
    paddingVertical: 40,
    backgroundColor: Colors.white,
    borderRadius: 24,
  },
  emptyText: {
    color: Colors.textSecondary,
    marginTop: 12,
    marginBottom: 20,
  },
  addBookingBtn: {
    backgroundColor: Colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 16,
  },
  addBookingBtnText: {
    color: Colors.white,
    fontWeight: "bold",
  },
  statCard: {
    marginRight: 12,
    marginBottom: 12,
    borderRadius: 16,
    overflow: "hidden",
  },
  statGradient: {
    padding: 16,
    justifyContent: "space-between",
  },
  statIconContainer: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: "rgba(255,255,255,0.2)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  statValue: {
    color: Colors.white,
    fontSize: 18,
    fontWeight: "bold",
    marginBottom: 4,
  },
  statTitle: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 12,
  },
});
