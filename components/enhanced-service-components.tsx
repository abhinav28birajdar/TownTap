/**
 * ENHANCED UI COMPONENTS FOR NEW SERVICES
 * Gamification, bookings, subscriptions, ratings components
 */

import React from "react";
import { Text, TouchableOpacity, View } from "react-native";

// GAMIFICATION COMPONENTS

export const BadgeDisplay = ({ badge, size = "medium" }: any) => {
  const sizeMap = {
    small: 60,
    medium: 100,
    large: 150,
  };

  const rarityColors = {
    common: "#9CA3AF",
    rare: "#3B82F6",
    epic: "#8B5CF6",
    legendary: "#F59E0B",
  };

  return (
    <View className="items-center gap-2">
      <View
        className="rounded-full border-4 items-center justify-center"
        style={{
          width: (sizeMap as any)[size],
          height: (sizeMap as any)[size],
          backgroundColor: `${(rarityColors as any)[badge.rarity || "common"]}20`,
          borderColor: (rarityColors as any)[badge.rarity || "common"],
        }}
      >
        <Text className="text-3xl">{badge.icon}</Text>
      </View>
      <Text className="font-semibold text-center">{badge.name}</Text>
    </View>
  );
};

export const LevelProgressCard = ({ level, nextLevelXP }: any) => {
  const progress = level.currentXP ? (level.currentXP / nextLevelXP) * 100 : 0;

  return (
    <View className="bg-gradient-to-r from-blue-500 to-purple-600 rounded-2xl p-6 text-white">
      <View className="flex-row items-center justify-between mb-4">
        <Text className="text-2xl font-bold text-white">{level.tier}</Text>
        <Text className="text-4xl">{level.icon}</Text>
      </View>

      <Text className="text-white opacity-90 mb-3">
        {level.currentXP || 0} / {nextLevelXP} XP
      </Text>

      <View className="bg-white bg-opacity-20 rounded-full h-3 overflow-hidden">
        <View
          className="bg-white h-full"
          style={{ width: `${Math.min(progress, 100)}%` }}
        />
      </View>

      <View className="flex-row gap-2 mt-4">
        {level.benefits?.slice(0, 2).map((benefit: string, idx: number) => (
          <Text
            key={idx}
            className="text-xs bg-white bg-opacity-20 text-white px-3 py-1 rounded-full"
          >
            {benefit}
          </Text>
        ))}
      </View>
    </View>
  );
};

export const LeaderboardCard = ({ entry, rank }: any) => {
  const medalEmoji = {
    1: "🥇",
    2: "🥈",
    3: "🥉",
  };

  return (
    <View className="flex-row items-center gap-3 bg-white rounded-xl p-4 mb-2">
      <Text className="text-2xl">
        {medalEmoji[rank as keyof typeof medalEmoji] || `#${rank}`}
      </Text>
      <View className="flex-1">
        <Text className="font-bold">{entry.username}</Text>
        <Text className="text-sm text-gray-500">{entry.badges} badges</Text>
      </View>
      <View className="items-end">
        <Text className="font-bold text-lg">
          {entry.points.toLocaleString()}
        </Text>
        <Text className="text-xs text-green-600">+{entry.streak} streak</Text>
      </View>
    </View>
  );
};

// BOOKING COMPONENTS

export const TimeSlotGrid = ({ slots, onSelect, selected }: any) => {
  return (
    <View className="flex-row flex-wrap gap-2">
      {slots.map((slot: any, idx: number) => (
        <TouchableOpacity
          key={idx}
          onPress={() => onSelect(slot)}
          className={`flex-1 min-w-24 py-3 rounded-lg border-2 items-center ${
            selected?.id === slot.id
              ? "bg-blue-500 border-blue-600"
              : "border-gray-200"
          }`}
        >
          <Text
            className={`font-semibold text-sm ${
              selected?.id === slot.id ? "text-white" : "text-gray-700"
            }`}
          >
            {slot.startTime}
          </Text>
          <Text
            className={`text-xs ${selected?.id === slot.id ? "text-blue-100" : "text-gray-500"}`}
          >
            {slot.available ? "Available" : "Booked"}
          </Text>
        </TouchableOpacity>
      ))}
    </View>
  );
};

export const BookingCard = ({ booking }: any) => {
  const statusColors = {
    confirmed: "bg-green-100 text-green-800",
    pending: "bg-yellow-100 text-yellow-800",
    completed: "bg-blue-100 text-blue-800",
    cancelled: "bg-red-100 text-red-800",
  };

  return (
    <View className="bg-white rounded-xl p-4 mb-3 border border-gray-100">
      <View className="flex-row items-start justify-between mb-3">
        <View className="flex-1">
          <Text className="font-bold text-lg">{booking.serviceName}</Text>
          <Text className="text-sm text-gray-600">{booking.customerName}</Text>
        </View>
        <View
          className={`px-3 py-1 rounded-full ${(statusColors as any)[booking.status as any] || "bg-gray-100"}`}
        >
          <Text className="text-xs font-semibold">{booking.status}</Text>
        </View>
      </View>

      <View className="flex-row items-center gap-2 text-gray-600 text-sm">
        <Text>📅 {new Date(booking.date).toLocaleDateString()}</Text>
        <Text>•</Text>
        <Text>⏰ {booking.startTime}</Text>
      </View>

      <View className="flex-row gap-2 mt-3">
        <TouchableOpacity className="flex-1 bg-blue-500 rounded-lg py-2 items-center">
          <Text className="text-white font-semibold">Reschedule</Text>
        </TouchableOpacity>
        <TouchableOpacity className="flex-1 bg-gray-100 rounded-lg py-2 items-center">
          <Text className="text-gray-700 font-semibold">View Details</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// RATINGS COMPONENTS

export const RatingBreakdown = ({ summary }: any) => {
  return (
    <View className="bg-white rounded-xl p-4">
      <View className="mb-4">
        <View className="flex-row items-end gap-2">
          <Text className="text-4xl font-bold">{summary.averageRating}</Text>
          <Text className="text-gray-500 mb-1">/ 5.0</Text>
        </View>
        <Text className="text-sm text-gray-600 mt-1">
          {summary.totalReviews} reviews • {summary.verifiedReviews} verified
        </Text>
      </View>

      {[5, 4, 3, 2, 1].map((stars) => {
        const count = summary.ratingDistribution[stars] || 0;
        const percentage = (count / summary.totalReviews) * 100;

        return (
          <View key={stars} className="flex-row items-center gap-2 mb-2">
            <Text className="text-sm text-gray-600 w-8">{stars}★</Text>
            <View className="flex-1 h-2 bg-gray-200 rounded-full overflow-hidden">
              <View
                className="bg-yellow-400 h-full"
                style={{ width: `${percentage}%` }}
              />
            </View>
            <Text className="text-xs text-gray-500 w-8 text-right">
              {count}
            </Text>
          </View>
        );
      })}
    </View>
  );
};

export const ReviewCard = ({ review, onHelpful }: any) => {
  return (
    <View className="bg-white rounded-xl p-4 mb-3 border border-gray-100">
      <View className="flex-row items-start justify-between mb-2">
        <View>
          <Text className="font-semibold">{review.rating}★</Text>
          <Text className="text-xs text-gray-600">{review.title}</Text>
        </View>
        {review.verified && (
          <View className="bg-green-100 rounded-full px-2 py-0.5">
            <Text className="text-xs text-green-700 font-semibold">
              ✓ Verified
            </Text>
          </View>
        )}
      </View>

      <Text className="text-sm text-gray-700 leading-5 mb-3">
        {review.description}
      </Text>

      <View className="flex-row gap-2 items-center">
        <TouchableOpacity
          onPress={() => onHelpful(review.id, true)}
          className="flex-row items-center gap-1 px-2 py-1 text-gray-600"
        >
          <Text>👍 Helpful ({review.helpful})</Text>
        </TouchableOpacity>
        <TouchableOpacity
          onPress={() => onHelpful(review.id, false)}
          className="flex-row items-center gap-1 px-2 py-1 text-gray-600"
        >
          <Text>👎 ({review.unhelpful})</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
};

// SUBSCRIPTION COMPONENTS

export const SubscriptionPlanCard = ({ plan, isSelected, onSelect }: any) => {
  return (
    <TouchableOpacity
      onPress={() => onSelect(plan)}
      className={`rounded-xl p-4 mb-3 border-2 ${
        isSelected ? "bg-blue-50 border-blue-500" : "bg-white border-gray-200"
      }`}
    >
      <View className="mb-3">
        <Text className="font-bold text-lg">{plan.name}</Text>
        <Text className="text-xs text-gray-600">{plan.description}</Text>
      </View>

      <View className="mb-4">
        <Text className="text-2xl font-bold">₹{plan.price}</Text>
        <Text className="text-xs text-gray-600">/{plan.billingCycle}</Text>
      </View>

      <View className="gap-2 mb-4">
        {plan.features.slice(0, 3).map((feature: string, idx: number) => (
          <View key={idx} className="flex-row items-start gap-2">
            <Text className="text-green-500">✓</Text>
            <Text className="text-sm text-gray-700 flex-1">{feature}</Text>
          </View>
        ))}
      </View>

      <TouchableOpacity
        className={`py-2.5 rounded-lg items-center ${
          isSelected ? "bg-blue-500" : "bg-gray-100"
        }`}
      >
        <Text
          className={`font-semibold ${isSelected ? "text-white" : "text-gray-700"}`}
        >
          {isSelected ? "Selected" : "Choose Plan"}
        </Text>
      </TouchableOpacity>
    </TouchableOpacity>
  );
};

// INSURANCE COMPONENTS

export const InsuranceCoverageCard = ({ plan }: any) => {
  return (
    <View className="bg-gradient-to-r from-red-500 to-pink-600 rounded-xl p-4 text-white mb-3">
      <Text className="font-bold text-lg mb-2">{plan.name}</Text>
      <Text className="text-sm text-white opacity-90 mb-4">
        {plan.description}
      </Text>

      <View className="flex-row justify-between mb-3">
        <View>
          <Text className="text-xs opacity-75">Coverage</Text>
          <Text className="font-bold">₹{plan.coverageAmount}</Text>
        </View>
        <View>
          <Text className="text-xs opacity-75">Premium</Text>
          <Text className="font-bold">₹{plan.monthlyPremium}/mo</Text>
        </View>
        <View>
          <Text className="text-xs opacity-75">Deductible</Text>
          <Text className="font-bold">₹{plan.deductible}</Text>
        </View>
      </View>

      <TouchableOpacity className="bg-white rounded-lg py-2 items-center">
        <Text className="text-pink-600 font-bold">Learn More</Text>
      </TouchableOpacity>
    </View>
  );
};

// INSIGHTS COMPONENTS

export const InsightCard = ({ insight }: any) => {
  const priorityColors = {
    critical: "bg-red-100 border-red-300",
    high: "bg-orange-100 border-orange-300",
    medium: "bg-yellow-100 border-yellow-300",
    low: "bg-green-100 border-green-300",
  };

  return (
    <View
      className={`rounded-xl p-4 mb-3 border-2 ${(priorityColors as any)[insight.priority] || "bg-gray-100"}`}
    >
      <View className="flex-row items-start justify-between mb-2">
        <Text className="font-bold flex-1">{insight.insight}</Text>
        <View className="text-xs bg-black bg-opacity-20 px-2 py-1 rounded">
          <Text className="font-semibold text-gray-800">
            {insight.confidence}%
          </Text>
        </View>
      </View>

      <Text className="text-sm text-gray-700 mb-3">
        {insight.recommendation}
      </Text>

      {insight.estimatedImpact && (
        <Text className="text-xs font-semibold text-gray-600">
          💡 Estimated Impact: {insight.estimatedImpact}
        </Text>
      )}
    </View>
  );
};

export default {
  BadgeDisplay,
  LevelProgressCard,
  LeaderboardCard,
  TimeSlotGrid,
  BookingCard,
  RatingBreakdown,
  ReviewCard,
  SubscriptionPlanCard,
  InsuranceCoverageCard,
  InsightCard,
};
