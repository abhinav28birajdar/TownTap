import { Card, CardContent, CardHeader } from "@/components/ui/Card";
import { Text } from "@/components/ui/Text";
import { Spacing } from "@/constants/spacing";
import { getThemeColors, useTheme } from "@/hooks/use-theme";
import { Ionicons } from "@expo/vector-icons";
import React from "react";
import { ScrollView, StyleSheet, View } from "react-native";

export default function ChatbotAnalyticsScreen() {
  const { colorScheme } = useTheme();
  const colors = getThemeColors(colorScheme);

  // Mock analytics data
  const stats = {
    totalConversations: 124,
    resolutionRate: "85%",
    avgResponseTime: "0.5s",
    topQueries: [
      { query: "Business Hours", count: 45 },
      { query: "Parking", count: 32 },
      { query: "Pricing", count: 28 },
      { query: "Services", count: 19 },
    ],
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
    >
      <View style={styles.header}>
        <Text variant="headline-medium">Bot Analytics</Text>
        <Text variant="body-medium" style={{ color: colors.textSecondary }}>
          Performance metrics for your automated assistant.
        </Text>
      </View>

      <View style={styles.statsRow}>
        <Card
          style={
            [
              styles.statCard as any,
              { flex: 1, marginRight: Spacing.sm },
            ] as any
          }
        >
          <CardContent style={{ alignItems: "center" }}>
            <Text variant="display-small" style={{ color: colors.primary }}>
              {stats.totalConversations}
            </Text>
            <Text variant="label-small" style={{ color: colors.textSecondary }}>
              Conversations
            </Text>
          </CardContent>
        </Card>
        <Card
          style={
            [styles.statCard as any, { flex: 1, marginLeft: Spacing.sm }] as any
          }
        >
          <CardContent style={{ alignItems: "center" }}>
            <Text variant="display-small" style={{ color: colors.success }}>
              {stats.resolutionRate}
            </Text>
            <Text variant="label-small" style={{ color: colors.textSecondary }}>
              Resolved by Bot
            </Text>
          </CardContent>
        </Card>
      </View>

      <Card style={styles.card}>
        <CardHeader title="Top Customer Questions" />
        <CardContent>
          {stats.topQueries.map((item, index) => (
            <View key={index} style={styles.queryRow}>
              <Text style={{ flex: 1 }}>{item.query}</Text>
              <View style={styles.barContainer}>
                <View
                  style={[
                    styles.bar,
                    {
                      width: `${(item.count / 50) * 100}%`,
                      backgroundColor: colors.primary,
                    },
                  ]}
                />
              </View>
              <Text
                style={{
                  width: 30,
                  textAlign: "right",
                  color: colors.textSecondary,
                }}
              >
                {item.count}
              </Text>
            </View>
          ))}
        </CardContent>
      </Card>

      <Card style={styles.card}>
        <CardHeader title="Sentiment Analysis" />
        <CardContent
          style={{
            flexDirection: "row",
            justifyContent: "space-around",
            alignItems: "center",
          }}
        >
          <View style={{ alignItems: "center" }}>
            <Ionicons name="happy-outline" size={32} color={colors.success} />
            <Text variant="title-medium">70%</Text>
            <Text variant="label-small">Positive</Text>
          </View>
          <View style={{ alignItems: "center" }}>
            <Ionicons
              name="nutrition-outline"
              size={32}
              color={colors.warning}
            />
            <Text variant="title-medium">20%</Text>
            <Text variant="label-small">Neutral</Text>
          </View>
          <View style={{ alignItems: "center" }}>
            <Ionicons name="sad-outline" size={32} color={colors.error} />
            <Text variant="title-medium">10%</Text>
            <Text variant="label-small">Negative</Text>
          </View>
        </CardContent>
      </Card>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    padding: Spacing.md,
  },
  header: {
    marginBottom: Spacing.lg,
  },
  statsRow: {
    flexDirection: "row",
    marginBottom: Spacing.md,
  },
  statCard: {
    paddingVertical: Spacing.md,
  },
  card: {
    marginBottom: Spacing.md,
  },
  queryRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
  },
  barContainer: {
    flex: 1,
    height: 8,
    backgroundColor: "#f0f0f0",
    borderRadius: 4,
    marginHorizontal: 12,
  },
  bar: {
    height: "100%",
    borderRadius: 4,
  },
});
