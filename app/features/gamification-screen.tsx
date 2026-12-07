/**
 * GAMIFICATION SCREEN
 * Display user badges, achievements, leaderboard, streaks, and daily challenges
 */

import {
    BadgeDisplay,
    LeaderboardCard,
    LevelProgressCard,
} from "@/components/enhanced-service-components";
import { useGamification } from "@/hooks/use-enhanced-services";
import React, { useState } from "react";
import { ScrollView, Text, TouchableOpacity, View } from "react-native";

export default function GamificationScreen({ userId }: { userId: string }) {
  const { badges, leaderboard, level, streak, loading } = useGamification(
    userId,
  ) as any;
  const [activeTab, setActiveTab] = useState<
    "badges" | "challenges" | "leaderboard"
  >("badges");

  if (loading) {
    return (
      <View className="flex-1 items-center justify-center bg-gray-50">
        <Text>Loading achievements...</Text>
      </View>
    );
  }

  return (
    <ScrollView className="flex-1 bg-gray-50">
      {/* HEADER WITH LEVEL */}
      <View className="px-4 pt-4 pb-2">
        {level && <LevelProgressCard level={level} nextLevelXP={5000} />}
      </View>

      {/* STREAK COUNTER */}
      {streak && (
        <View className="mx-4 mt-4 bg-amber-100 rounded-xl p-4 flex-row items-center justify-between">
          <View>
            <Text className="text-sm text-amber-800">Active Streak</Text>
            <Text className="text-3xl font-bold text-amber-900">
              {streak.days} Days
            </Text>
          </View>
          <Text className="text-5xl">🔥</Text>
        </View>
      )}

      {/* TABS */}
      <View className="mt-4 px-4 flex-row gap-2 mb-4">
        {(["badges", "challenges", "leaderboard"] as const).map((tab) => (
          <TouchableOpacity
            key={tab}
            onPress={() => setActiveTab(tab)}
            className={`flex-1 py-2 px-3 rounded-lg ${
              activeTab === tab ? "bg-blue-500" : "bg-gray-200"
            }`}
          >
            <Text
              className={`text-center font-semibold ${
                activeTab === tab ? "text-white" : "text-gray-700"
              }`}
            >
              {tab.charAt(0).toUpperCase() + tab.slice(1)}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      {/* BADGES TAB */}
      {activeTab === "badges" && (
        <View className="px-4 pb-6">
          <Text className="text-lg font-bold mb-4">Your Badges</Text>
          <View className="flex-row flex-wrap gap-4 justify-around">
            {badges.map((badge: any, idx: number) => (
              <BadgeDisplay key={idx} badge={badge} size="medium" />
            ))}
          </View>
        </View>
      )}

      {/* CHALLENGES TAB */}
      {activeTab === "challenges" && (
        <View className="px-4 pb-6">
          <Text className="text-lg font-bold mb-4">Daily Challenges</Text>
          <View className="gap-3">
            {[
              { title: "Make a Purchase", reward: 50, progress: 1, max: 1 },
              { title: "Leave a Review", reward: 100, progress: 0, max: 1 },
              { title: "Refer a Friend", reward: 75, progress: 2, max: 3 },
              { title: "Share a Deal", reward: 125, progress: 0, max: 1 },
            ].map((challenge, idx) => (
              <View
                key={idx}
                className="bg-white rounded-lg p-4 flex-row items-center justify-between"
              >
                <View className="flex-1">
                  <Text className="font-semibold">{challenge.title}</Text>
                  <View className="mt-2 h-2 bg-gray-200 rounded-full overflow-hidden">
                    <View
                      className="bg-green-500 h-full"
                      style={{
                        width: `${(challenge.progress / challenge.max) * 100}%`,
                      }}
                    />
                  </View>
                </View>
                <View className="items-end ml-4">
                  <Text className="font-bold text-green-600">
                    +{challenge.reward}
                  </Text>
                  <Text className="text-xs text-gray-600">
                    {challenge.progress}/{challenge.max}
                  </Text>
                </View>
              </View>
            ))}
          </View>
        </View>
      )}

      {/* LEADERBOARD TAB */}
      {activeTab === "leaderboard" && (
        <View className="px-4 pb-6">
          <Text className="text-lg font-bold mb-4">Top Contributors</Text>
          {leaderboard.map((entry: any, idx: number) => (
            <LeaderboardCard key={idx} entry={entry} rank={idx + 1} />
          ))}
        </View>
      )}
    </ScrollView>
  );
}
