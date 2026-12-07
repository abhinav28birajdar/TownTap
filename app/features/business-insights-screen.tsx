/**
 * BUSINESS INSIGHTS DASHBOARD
 * AI-powered analytics, forecasting, and optimization recommendations
 */

import { InsightCard } from "@/components/enhanced-service-components";
import { useBusinessInsights } from "@/hooks/use-enhanced-services";
import React, { useState } from "react";
import {
    Dimensions,
    ScrollView,
    Text,
    TouchableOpacity,
    View
} from "react-native";

const { width } = Dimensions.get("window");

export default function BusinessInsightsScreen({
  businessId,
}: {
  businessId: string;
}) {
  const { insights, forecast, segments, optimizations, loading } =
    useBusinessInsights(businessId) as any;
  const [activeTab, setActiveTab] = useState<
    "insights" | "forecast" | "segments" | "optimize"
  >("insights");

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <Text>Analyzing your business...</Text>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-gray-50">
      {/* KEY METRICS */}
      <View className="px-4 pt-4 pb-4">
        <View className="grid gap-2">
          <View className="flex-row gap-2">
            <View className="flex-1 bg-white rounded-lg p-4">
              <Text className="text-xs text-gray-600 mb-1">Revenue</Text>
              <Text className="text-2xl font-bold">₹2.3L</Text>
              <Text className="text-xs text-green-600 mt-1">
                ↑ 12% vs last month
              </Text>
            </View>
            <View className="flex-1 bg-white rounded-lg p-4">
              <Text className="text-xs text-gray-600 mb-1">Customers</Text>
              <Text className="text-2xl font-bold">1,240</Text>
              <Text className="text-xs text-orange-600 mt-1">↓ 5% churn</Text>
            </View>
          </View>

          <View className="flex-row gap-2">
            <View className="flex-1 bg-white rounded-lg p-4">
              <Text className="text-xs text-gray-600 mb-1">Avg Order</Text>
              <Text className="text-2xl font-bold">₹½K</Text>
              <Text className="text-xs text-gray-500 mt-1">
                Same as last month
              </Text>
            </View>
            <View className="flex-1 bg-white rounded-lg p-4">
              <Text className="text-xs text-gray-600 mb-1">Rating</Text>
              <Text className="text-2xl font-bold">4.6★</Text>
              <Text className="text-xs text-green-600 mt-1">
                Based on 245 reviews
              </Text>
            </View>
          </View>
        </View>
      </View>

      {/* TABS */}
      <View className="px-4 flex-row gap-2 mb-4">
        {(["insights", "forecast", "segments", "optimize"] as const).map(
          (tab) => (
            <TouchableOpacity
              key={tab}
              onPress={() => setActiveTab(tab)}
              className={`flex-1 py-2 px-2 rounded-lg ${activeTab === tab ? "bg-blue-500" : "bg-gray-200"}`}
            >
              <Text
                className={`text-center font-semibold text-xs ${
                  activeTab === tab ? "text-white" : "text-gray-700"
                }`}
              >
                {tab === "insights" && "💡 Insights"}
                {tab === "forecast" && "📈 Forecast"}
                {tab === "segments" && "👥 Segments"}
                {tab === "optimize" && "⚡ Optimize"}
              </Text>
            </TouchableOpacity>
          ),
        )}
      </View>

      {/* INSIGHTS TAB */}
      {activeTab === "insights" && (
        <View className="px-4 pb-6">
          <Text className="text-lg font-bold mb-4">AI Insights</Text>
          {insights.map((insight: any, idx: number) => (
            <InsightCard key={idx} insight={insight} />
          ))}
        </View>
      )}

      {/* FORECAST TAB */}
      {activeTab === "forecast" && forecast && (
        <View className="px-4 pb-6">
          <Text className="text-lg font-bold mb-4">
            Revenue Forecast (30 Days)
          </Text>

          <View className="bg-white rounded-lg p-4 mb-4">
            <View className="flex-row items-end gap-1 h-32 mb-4">
              {forecast.forecasts.slice(0, 7).map((day: any, idx: number) => {
                const maxRevenue = Math.max(
                  ...forecast.forecasts.map((f: any) => f.predictedRevenue),
                );
                const height = (day.predictedRevenue / maxRevenue) * 100;

                return (
                  <View
                    key={idx}
                    className="flex-1 bg-blue-500 rounded-t"
                    style={{ height: `${height}%` }}
                  />
                );
              })}
            </View>

            <View className="flex-row items-center justify-between">
              <Text className="font-semibold">
                Trend: {forecast.trend.toUpperCase()}
              </Text>
              <Text className="text-sm text-gray-600">
                +{forecast.seasonalAdjustment}% seasonal
              </Text>
            </View>
          </View>

          <Text className="font-semibold mb-2">Upcoming High-Revenue Days</Text>
          {forecast.forecasts
            .filter((f: any) => f.predictedRevenue > 30000)
            .slice(0, 3)
            .map((day: any, idx: number) => (
              <View
                key={idx}
                className="bg-green-50 rounded-lg p-3 mb-2 flex-row items-center justify-between"
              >
                <View>
                  <Text className="font-semibold">
                    {new Date(day.date).toLocaleDateString()}
                  </Text>
                  <Text className="text-sm text-gray-600">
                    Predicted: ₹{day.predictedRevenue}
                  </Text>
                </View>
                <Text className="text-2xl">📈</Text>
              </View>
            ))}
        </View>
      )}

      {/* SEGMENTS TAB */}
      {activeTab === "segments" && segments && (
        <View className="px-4 pb-6">
          <Text className="text-lg font-bold mb-4">Customer Segments</Text>

          {segments.segments.map((segment: any, idx: number) => (
            <View key={idx} className="bg-white rounded-lg p-4 mb-3">
              <View className="flex-row items-start justify-between mb-3">
                <View>
                  <Text className="font-bold">{segment.name}</Text>
                  <Text className="text-sm text-gray-600">
                    {segment.size.toLocaleString()} customers
                  </Text>
                </View>
                <View className="bg-blue-100 rounded-full px-3 py-1">
                  <Text className="text-xs font-bold text-blue-700">
                    ₹{segment.averageSpend.toLocaleString()}
                  </Text>
                </View>
              </View>

              <View className="mb-2">
                <View className="flex-row items-center justify-between mb-1">
                  <Text className="text-xs text-gray-600">Churn Risk</Text>
                  <Text className="text-xs font-semibold">
                    {segment.churnRisk}%
                  </Text>
                </View>
                <View className="h-2 bg-gray-200 rounded-full overflow-hidden">
                  <View
                    className={`h-full ${segment.churnRisk > 50 ? "bg-red-500" : "bg-green-500"}`}
                    style={{ width: `${segment.churnRisk}%` }}
                  />
                </View>
              </View>

              {segment.recommendations.length > 0 && (
                <View className="mt-2 p-2 bg-blue-50 rounded">
                  <Text className="text-xs font-semibold text-blue-900 mb-1">
                    💡 Recommendation
                  </Text>
                  <Text className="text-xs text-blue-800">
                    {segment.recommendations[0]}
                  </Text>
                </View>
              )}
            </View>
          ))}
        </View>
      )}

      {/* OPTIMIZATION TAB */}
      {activeTab === "optimize" && optimizations && (
        <View className="px-4 pb-6">
          <Text className="text-lg font-bold mb-4">
            Performance Optimization
          </Text>

          {optimizations.optimizations
            .sort((a: any, b: any) => b.priority - a.priority)
            .map((opt: any, idx: number) => (
              <TouchableOpacity
                key={idx}
                className="bg-white rounded-lg p-4 mb-3 border-l-4"
                style={{
                  borderLeftColor:
                    opt.priority >= 8
                      ? "#DC2626"
                      : opt.priority >= 6
                        ? "#F59E0B"
                        : "#10B981",
                }}
              >
                <View className="flex-row items-start justify-between mb-2">
                  <Text className="font-bold flex-1">{opt.recommendation}</Text>
                  <View className="bg-blue-100 rounded-full px-2 py-1">
                    <Text className="text-xs font-bold text-blue-700">
                      +{opt.projectedImprovement}%
                    </Text>
                  </View>
                </View>

                <Text className="text-sm text-gray-600 mb-2">
                  Area: {opt.area}
                </Text>

                <View className="flex-row items-center gap-4">
                  {opt.estimatedCost > 0 && (
                    <View>
                      <Text className="text-xs text-gray-500">Investment</Text>
                      <Text className="font-bold">₹{opt.estimatedCost}</Text>
                    </View>
                  )}
                  <View>
                    <Text className="text-xs text-gray-500">ROI</Text>
                    <Text className="font-bold text-green-600">{opt.roi}%</Text>
                  </View>
                  <TouchableOpacity className="flex-1 bg-blue-500 rounded py-1 items-center">
                    <Text className="text-white text-xs font-semibold">
                      Learn More
                    </Text>
                  </TouchableOpacity>
                </View>
              </TouchableOpacity>
            ))}
        </View>
      )}
    </ScrollView>
  );
}
