/**
 * Enhanced Business Analytics Dashboard
 * Real-time metrics, insights, and performance tracking
 */

import {
    GlassBackground,
    GlassButton,
    GlassCard,
    GlassStatsCard,
} from "@/components/ui/glassmorphism";
import { useAuth } from "@/contexts/auth-context";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import { router } from "expo-router";
import React, { useEffect, useState } from "react";
import {
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    useWindowDimensions,
    View,
} from "react-native";
import { BarChart, LineChart } from "react-native-chart-kit";

export interface Alert {
  id: string;
  type: "warning" | "success" | "info";
  title: string;
  message: string;
}

const DEMO_METRICS = {
  totalOrders: 342,
  totalRevenue: 145250,
  avgOrderValue: 425,
  totalCustomers: 89,
  repeatingCustomers: 34,
  averageRating: 4.6,
  totalReviews: 127,
  peakHours: [
    { hour: 12, orderCount: 45 },
    { hour: 13, orderCount: 52 },
    { hour: 18, orderCount: 38 },
  ],
  topProducts: [
    { id: "1", name: "Biryani", sales: 156, revenue: 39000 },
    { id: "2", name: "Butter Chicken", sales: 142, revenue: 35500 },
  ],
  topServices: [
    { id: "1", name: "Haircut", bookings: 89, revenue: 26700 },
    { id: "2", name: "Facial", bookings: 56, revenue: 22400 },
  ],
  conversionRate: 3.2,
  customerRetentionRate: 38.2,
};

export default function BusinessAnalyticsDashboard() {
  const { user, profile } = useAuth();
  const { width } = useWindowDimensions();

  const [metrics, setMetrics] = useState(DEMO_METRICS);
  const [insights, setInsights] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [queueMetrics, setQueueMetrics] = useState<any>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [selectedPeriod, setSelectedPeriod] = useState("7d");

  useEffect(() => {
    loadData();
  }, [user, selectedPeriod]);

  const loadData = async () => {
    try {
      if (profile?.id) {
        // Load business analytics
        // const businessMetrics = await businessAnalyticsService.getBusinessMetrics(
        //   profile.id,
        //   selectedPeriod === '7d' ? 7 : 30
        // );
        // if (businessMetrics) setMetrics(businessMetrics);

        // Load insights
        // const businessInsights = await aiBusinessAssistant.getBusinessInsights(profile.id);
        // setInsights(businessInsights);

        // Load queue metrics
        // const queue = await queuePredictionService.getQueueMetrics(profile.id);
        // setQueueMetrics(queue);

        // Load alerts
        // const performanceAlerts = await businessAnalyticsService.getPerformanceAlerts(profile.id);
        // Convert alerts to proper format
        const alertList: Alert[] = [
          {
            id: "1",
            type: "success",
            title: "✅ Great Performance",
            message: "You are trending in your category this week!",
          },
          {
            id: "2",
            type: "warning",
            title: "⚠️ Low Stock Alert",
            message: "Biryani rice inventory running low. Reorder soon.",
          },
        ];
        setAlerts(alertList);
      }
    } catch (error) {
      console.error("Error loading analytics:", error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const chartData = {
    labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
    datasets: [
      {
        data: [25000, 28000, 31000, 29000, 32000, 35000, 38000],
        strokeWidth: 2,
      },
    ],
  };

  const hourlyData = {
    labels: ["9am", "12pm", "3pm", "6pm", "9pm"],
    datasets: [
      {
        data: [15, 45, 28, 38, 22],
      },
    ],
  };

  return (
    <GlassBackground>
      <ScrollView
        style={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.greeting}>
              Welcome, {profile?.full_name}! 👋
            </Text>
            <Text style={styles.subGreeting}>Business Dashboard</Text>
          </View>
          <TouchableOpacity onPress={() => router.push("/business/settings")}>
            <Ionicons name="settings" size={28} color="#6366F1" />
          </TouchableOpacity>
        </View>

        {/* Period Selector */}
        <View style={styles.periodSelector}>
          {["7d", "30d", "90d"].map((period) => (
            <TouchableOpacity
              key={period}
              onPress={() => setSelectedPeriod(period)}
              style={[
                styles.periodButton,
                selectedPeriod === period && styles.periodButtonActive,
              ]}
            >
              <Text
                style={[
                  styles.periodText,
                  selectedPeriod === period && styles.periodTextActive,
                ]}
              >
                {period === "7d"
                  ? "7 Days"
                  : period === "30d"
                    ? "30 Days"
                    : "90 Days"}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Key Metrics */}
        <View style={styles.metricsSection}>
          <Text style={styles.sectionTitle}>📊 Key Metrics</Text>
          <GlassStatsCard
            label="Total Orders"
            value={metrics.totalOrders}
            icon={<Ionicons name="bag-handle" size={24} color="#6366F1" />}
            color="#6366F1"
            change={12}
          />
          <GlassStatsCard
            label="Total Revenue"
            value={`₹${(metrics.totalRevenue / 1000).toFixed(1)}K`}
            icon={<Ionicons name="cash" size={24} color="#10B981" />}
            color="#10B981"
            change={8}
          />
          <GlassStatsCard
            label="Average Rating"
            value={`${metrics.averageRating}/5`}
            icon={<Ionicons name="star" size={24} color="#F59E0B" />}
            color="#F59E0B"
            change={2}
          />
          <GlassStatsCard
            label="Repeating Customers"
            value={`${metrics.repeatingCustomers}/${metrics.totalCustomers}`}
            icon={<Ionicons name="people" size={24} color="#8B5CF6" />}
            color="#8B5CF6"
            change={15}
          />
        </View>

        {/* Revenue Chart */}
        <View style={styles.chartSection}>
          <Text style={styles.sectionTitle}>📈 Revenue Trend</Text>
          <GlassCard>
            <View style={styles.chartContainer}>
              <LineChart
                data={chartData}
                width={width - 48}
                height={220}
                chartConfig={{
                  backgroundColor: "transparent",
                  backgroundGradientFrom: "transparent",
                  backgroundGradientTo: "transparent",
                  color: (opacity = 1) => `rgba(99, 102, 241, ${opacity})`,
                  labelColor: (opacity = 1) =>
                    `rgba(100, 116, 139, ${opacity})`,
                  style: {
                    borderRadius: 16,
                  },
                }}
                bezier
                style={styles.chart}
              />
            </View>
          </GlassCard>
        </View>

        {/* Queue Status */}
        {queueMetrics && (
          <View style={styles.queueSection}>
            <Text style={styles.sectionTitle}>⏱️ Queue Status</Text>
            <GlassCard>
              <View style={styles.queueContent}>
                <View>
                  <Text style={styles.queueLabel}>Current Queue</Text>
                  <Text style={styles.queueValue}>
                    {queueMetrics.currentQueueLength} customers
                  </Text>
                  <Text style={styles.queueETA}>
                    Est. wait: {queueMetrics.estimatedWaitMinutes} mins
                  </Text>
                </View>
                <LinearGradient
                  colors={["#6366F1", "#8B5CF6"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.queueStatus}
                >
                  <Text style={styles.queueStatusText}>
                    {queueMetrics.isBusy ? "Busy" : "Normal"}
                  </Text>
                </LinearGradient>
              </View>
            </GlassCard>
          </View>
        )}

        {/* Peak Hours */}
        <View style={styles.peakHoursSection}>
          <Text style={styles.sectionTitle}>🕐 Peak Hours</Text>
          <GlassCard>
            <View style={styles.chartContainer}>
              <BarChart
                data={hourlyData}
                width={width - 48}
                height={200}
                yAxisLabel=""
                yAxisSuffix=""
                chartConfig={{
                  backgroundColor: "transparent",
                  backgroundGradientFrom: "transparent",
                  backgroundGradientTo: "transparent",
                  color: (opacity = 1) => `rgba(99, 102, 241, ${opacity})`,
                  labelColor: (opacity = 1) =>
                    `rgba(100, 116, 139, ${opacity})`,
                  style: {
                    borderRadius: 16,
                  },
                }}
                style={styles.chart}
              />
            </View>
          </GlassCard>
        </View>

        {/* AI Insights */}
        <View style={styles.insightsSection}>
          <Text style={styles.sectionTitle}>💡 AI Insights</Text>
          {insights.length > 0 ? (
            insights.slice(0, 3).map((insight) => (
              <GlassCard key={insight.id} style={styles.insightCard}>
                <View style={styles.insightContent}>
                  <View
                    style={[
                      styles.insightIcon,
                      {
                        backgroundColor:
                          insight.type === "opportunity"
                            ? "#DBEAFE"
                            : insight.type === "warning"
                              ? "#FEE2E2"
                              : "#D1FAE5",
                      },
                    ]}
                  >
                    <Ionicons
                      name={
                        insight.type === "opportunity"
                          ? "bulb"
                          : insight.type === "warning"
                            ? "warning"
                            : "checkmark-circle"
                      }
                      size={24}
                      color={
                        insight.type === "opportunity"
                          ? "#0369A1"
                          : insight.type === "warning"
                            ? "#DC2626"
                            : "#059669"
                      }
                    />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.insightTitle}>{insight.title}</Text>
                    <Text style={styles.insightDescription}>
                      {insight.description}
                    </Text>
                    <Text style={styles.insightAction}>
                      {insight.actionableItem}
                    </Text>
                  </View>
                </View>
              </GlassCard>
            ))
          ) : (
            <GlassCard>
              <Text style={styles.emptyText}>
                No insights at the moment. Keep growing! 🚀
              </Text>
            </GlassCard>
          )}
        </View>

        {/* Alerts */}
        <View style={styles.alertsSection}>
          <Text style={styles.sectionTitle}>🔔 Alerts & Notifications</Text>
          {alerts.map((alert) => (
            <GlassCard key={alert.id} style={styles.alertCard}>
              <View style={styles.alertContent}>
                <View
                  style={[
                    styles.alertIcon,
                    {
                      backgroundColor:
                        alert.type === "warning"
                          ? "#FEF2F2"
                          : alert.type === "success"
                            ? "#F0FDF4"
                            : "#F0F9FF",
                    },
                  ]}
                >
                  <Ionicons
                    name={
                      alert.type === "warning" ? "warning" : "checkmark-circle"
                    }
                    size={24}
                    color={
                      alert.type === "warning"
                        ? "#DC2626"
                        : alert.type === "success"
                          ? "#16A34A"
                          : "#0284C7"
                    }
                  />
                </View>
                <View style={{ flex: 1 }}>
                  <Text style={styles.alertTitle}>{alert.title}</Text>
                  <Text style={styles.alertMessage}>{alert.message}</Text>
                </View>
              </View>
            </GlassCard>
          ))}
        </View>

        {/* Action Buttons */}
        <View style={styles.actionsSection}>
          <GlassButton
            title="View Full Analytics"
            onPress={() => router.push("/business/analytics")}
            size="large"
          />
          <GlassButton
            title="Chat Support"
            onPress={() => router.push("/business/support")}
            variant="secondary"
            size="large"
          />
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
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 20,
  },
  greeting: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1E293B",
    marginBottom: 4,
  },
  subGreeting: {
    fontSize: 14,
    color: "#64748B",
  },
  periodSelector: {
    flexDirection: "row",
    paddingHorizontal: 16,
    marginBottom: 24,
    gap: 8,
  },
  periodButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: "#E2E8F0",
    backgroundColor: "rgba(255, 255, 255, 0.5)",
  },
  periodButtonActive: {
    backgroundColor: "#6366F1",
    borderColor: "#6366F1",
  },
  periodText: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  periodTextActive: {
    color: "#FFF",
  },
  metricsSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1E293B",
    marginBottom: 12,
  },
  chartSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  chartContainer: {
    alignItems: "center",
    paddingVertical: 16,
  },
  chart: {
    borderRadius: 16,
  },
  queueSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  queueContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 16,
  },
  queueLabel: {
    fontSize: 12,
    color: "#64748B",
    marginBottom: 8,
  },
  queueValue: {
    fontSize: 24,
    fontWeight: "700",
    color: "#1E293B",
    marginBottom: 4,
  },
  queueETA: {
    fontSize: 12,
    color: "#6366F1",
    fontWeight: "600",
  },
  queueStatus: {
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 8,
  },
  queueStatusText: {
    color: "#FFF",
    fontWeight: "700",
  },
  peakHoursSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  insightsSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  insightCard: {
    marginBottom: 12,
  },
  insightContent: {
    flexDirection: "row",
    gap: 12,
    alignItems: "flex-start",
    padding: 12,
  },
  insightIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
  },
  insightTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
    marginBottom: 4,
  },
  insightDescription: {
    fontSize: 12,
    color: "#64748B",
    marginBottom: 6,
  },
  insightAction: {
    fontSize: 12,
    color: "#6366F1",
    fontWeight: "600",
  },
  alertsSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  alertCard: {
    marginBottom: 12,
  },
  alertContent: {
    flexDirection: "row",
    gap: 12,
    padding: 12,
  },
  alertIcon: {
    width: 44,
    height: 44,
    borderRadius: 10,
    justifyContent: "center",
    alignItems: "center",
  },
  alertTitle: {
    fontSize: 14,
    fontWeight: "700",
    color: "#1E293B",
    marginBottom: 4,
  },
  alertMessage: {
    fontSize: 12,
    color: "#64748B",
  },
  actionsSection: {
    paddingHorizontal: 16,
    gap: 12,
  },
  emptyText: {
    textAlign: "center",
    color: "#94A3B8",
    fontSize: 14,
    paddingVertical: 16,
  },
});
