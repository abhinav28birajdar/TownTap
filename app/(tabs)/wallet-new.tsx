/**
 * Enhanced Wallet Screen
 * Manage wallet balance, cashback, loyalty points, and transactions
 */

import {
    GlassBackground,
    GlassButton,
    GlassCard,
    GlassStatsCard,
} from "@/components/ui/glassmorphism";
import { useAuth } from "@/contexts/auth-context";
import { Wallet, WalletTransaction } from "@/lib/wallet-service";
import { Ionicons } from "@expo/vector-icons";
import { LinearGradient } from "expo-linear-gradient";
import React, { useEffect, useState } from "react";
import {
    RefreshControl,
    ScrollView,
    StyleSheet,
    Text,
    TouchableOpacity,
    useWindowDimensions,
    View
} from "react-native";

const DEMO_WALLET: Wallet = {
  id: "1",
  user_id: "user-1",
  balance: 2450,
  total_cashback: 1250,
  loyalty_points: 5670,
  status: "active",
  created_at: "2024-01-15",
  updated_at: "2024-04-01",
};

const DEMO_TRANSACTIONS: WalletTransaction[] = [
  {
    id: "1",
    wallet_id: "1",
    amount: 500,
    type: "credit",
    description: "Added via UPI",
    created_at: "2024-03-28T10:30:00",
  },
  {
    id: "2",
    wallet_id: "1",
    amount: -300,
    type: "debit",
    description: "Payment for order #1234",
    related_order_id: "1234",
    created_at: "2024-03-27T15:45:00",
  },
  {
    id: "3",
    wallet_id: "1",
    amount: 150,
    type: "cashback",
    description: "Cashback from Pizza Palace (10%)",
    related_order_id: "1235",
    created_at: "2024-03-27T16:20:00",
  },
  {
    id: "4",
    wallet_id: "1",
    amount: -200,
    type: "debit",
    description: "Payment for service booking",
    related_order_id: "1236",
    created_at: "2024-03-26T11:00:00",
  },
];

export default function WalletScreen() {
  const { user } = useAuth();
  const { width } = useWindowDimensions();

  const [wallet, setWallet] = useState<Wallet | null>(DEMO_WALLET);
  const [transactions, setTransactions] =
    useState<WalletTransaction[]>(DEMO_TRANSACTIONS);
  const [refreshing, setRefreshing] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<"wallet" | "cashback" | "points">(
    "wallet",
  );

  useEffect(() => {
    loadData();
  }, [user]);

  const loadData = async () => {
    try {
      if (user?.id) {
        // const userWallet = await walletService.getWallet(user.id);
        // setWallet(userWallet);
        // const txns = await walletService.getWalletTransactions(user.id, 20);
        // setTransactions(txns);
      }
    } catch (error) {
      console.error("Error loading wallet data:", error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = async () => {
    setRefreshing(true);
    await loadData();
    setRefreshing(false);
  };

  const renderTransaction = ({ item }: { item: WalletTransaction }) => (
    <TouchableOpacity activeOpacity={0.7} style={styles.transactionItem}>
      <View style={styles.transactionIcon}>
        <Ionicons
          name={
            item.type === "credit"
              ? "arrow-down"
              : item.type === "debit"
                ? "arrow-up"
                : "gift"
          }
          size={20}
          color={
            item.type === "credit" || item.type === "cashback"
              ? "#10B981"
              : "#EF4444"
          }
        />
      </View>
      <View style={styles.transactionMeta}>
        <Text style={styles.transactionTitle}>{item.description}</Text>
        <Text style={styles.transactionTime}>
          {new Date(item.created_at).toLocaleDateString()}
        </Text>
      </View>
      <Text
        style={[
          styles.transactionAmount,
          {
            color:
              item.type === "credit" || item.type === "cashback"
                ? "#10B981"
                : "#EF4444",
          },
        ]}
      >
        {item.amount >= 0 ? "+" : ""}₹{Math.abs(item.amount)}
      </Text>
    </TouchableOpacity>
  );

  return (
    <GlassBackground>
      <ScrollView
        style={styles.container}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={onRefresh} />
        }
        showsVerticalScrollIndicator={false}
      >
        {/* Main Wallet Card */}
        <View style={styles.walletCardContainer}>
          <LinearGradient
            colors={["#6366F1", "#8B5CF6"]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={styles.walletCard}
          >
            <View style={styles.walletHeader}>
              <Text style={styles.walletLabel}>Available Balance</Text>
              <Ionicons name="eye-outline" size={20} color="#FFFFFF" />
            </View>
            <Text style={styles.walletAmount}>₹{wallet?.balance || 0}</Text>
            <View style={styles.walletFooter}>
              <View>
                <Text style={styles.walletSubLabel}>Card Number</Text>
                <Text style={styles.walletSubValue}>**** **** **** 2450</Text>
              </View>
              <View>
                <Text style={styles.walletSubLabel}>Valid Till</Text>
                <Text style={styles.walletSubValue}>12/26</Text>
              </View>
            </View>
          </LinearGradient>
        </View>

        {/* Quick Stats */}
        <View style={styles.statsSection}>
          <GlassStatsCard
            label="Total Cashback Earned"
            value={`₹${wallet?.total_cashback || 0}`}
            icon={<Ionicons name="gift" size={24} color="#F59E0B" />}
            color="#F59E0B"
            change={8}
          />
          <GlassStatsCard
            label="Loyalty Points"
            value={wallet?.loyalty_points || 0}
            icon={<Ionicons name="star" size={24} color="#EF4444" />}
            color="#EF4444"
          />
        </View>

        {/* Action Buttons */}
        <View style={styles.actionsSection}>
          <TouchableOpacity style={styles.actionCard}>
            <LinearGradient
              colors={["#10B981", "#059669"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.actionGradient}
            >
              <Ionicons name="add" size={24} color="#FFF" />
              <Text style={styles.actionLabel}>Add Money</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard}>
            <LinearGradient
              colors={["#3B82F6", "#2563EB"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.actionGradient}
            >
              <Ionicons name="send" size={24} color="#FFF" />
              <Text style={styles.actionLabel}>Send Money</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard}>
            <LinearGradient
              colors={["#EC4899", "#DB2777"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.actionGradient}
            >
              <Ionicons name="card" size={24} color="#FFF" />
              <Text style={styles.actionLabel}>Withdraw</Text>
            </LinearGradient>
          </TouchableOpacity>

          <TouchableOpacity style={styles.actionCard}>
            <LinearGradient
              colors={["#F59E0B", "#D97706"]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={styles.actionGradient}
            >
              <Ionicons name="qr-code" size={24} color="#FFF" />
              <Text style={styles.actionLabel}>Req. Money</Text>
            </LinearGradient>
          </TouchableOpacity>
        </View>

        {/* Tab Section */}
        <View style={styles.tabsContainer}>
          {["wallet" as const, "cashback" as const, "points" as const].map(
            (tab) => (
              <TouchableOpacity
                key={tab}
                onPress={() => setActiveTab(tab)}
                style={[
                  styles.tabButton,
                  activeTab === tab && styles.tabButtonActive,
                ]}
              >
                <Text
                  style={[
                    styles.tabText,
                    activeTab === tab && styles.tabTextActive,
                  ]}
                >
                  {tab === "wallet"
                    ? "💳 Transactions"
                    : tab === "cashback"
                      ? "🎁 Cashback"
                      : "⭐ Points"}
                </Text>
              </TouchableOpacity>
            ),
          )}
        </View>

        {/* Transactions List */}
        {activeTab === "wallet" && (
          <View style={styles.transactionsSection}>
            <Text style={styles.sectionTitle}>Recent Transactions</Text>
            {transactions.length > 0 ? (
              transactions.map((transaction) => (
                <GlassCard key={transaction.id} style={styles.transactionCard}>
                  {renderTransaction({ item: transaction })}
                </GlassCard>
              ))
            ) : (
              <GlassCard>
                <Text style={styles.emptyText}>No transactions yet</Text>
              </GlassCard>
            )}
          </View>
        )}

        {/* Cashback Offers */}
        {activeTab === "cashback" && (
          <View style={styles.offersSection}>
            <Text style={styles.sectionTitle}>Current Cashback Offers</Text>
            <GlassCard style={styles.offerCard}>
              <View style={styles.offerContent}>
                <View>
                  <Text style={styles.offerTitle}>Pizza Palace</Text>
                  <Text style={styles.offerDesc}>
                    10% cashback on all orders
                  </Text>
                </View>
                <Text style={styles.offerRate}>10%</Text>
              </View>
            </GlassCard>
            <GlassCard style={styles.offerCard}>
              <View style={styles.offerContent}>
                <View>
                  <Text style={styles.offerTitle}>Premium Salon</Text>
                  <Text style={styles.offerDesc}>
                    ₹100 off on ₹500+ booking
                  </Text>
                </View>
                <Text style={styles.offerRate}>₹100</Text>
              </View>
            </GlassCard>
          </View>
        )}

        {/* Rewards */}
        {activeTab === "points" && (
          <View style={styles.rewardsSection}>
            <Text style={styles.sectionTitle}>Redeem Your Points</Text>
            <GlassCard style={styles.rewardCard}>
              <View style={styles.rewardContent}>
                <View>
                  <Text style={styles.rewardTitle}>
                    Convert to Wallet Credit
                  </Text>
                  <Text style={styles.rewardDesc}>100 points = ₹1</Text>
                </View>
                <GlassButton title="Redeem" onPress={() => {}} size="small" />
              </View>
            </GlassCard>
            <GlassCard style={styles.rewardCard}>
              <View style={styles.rewardContent}>
                <View>
                  <Text style={styles.rewardTitle}>Exclusive Discounts</Text>
                  <Text style={styles.rewardDesc}>
                    Use points for special offers
                  </Text>
                </View>
                <GlassButton
                  title="View"
                  onPress={() => {}}
                  size="small"
                  variant="secondary"
                />
              </View>
            </GlassCard>
          </View>
        )}

        <View style={{ height: 40 }} />
      </ScrollView>
    </GlassBackground>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  walletCardContainer: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 24,
  },
  walletCard: {
    borderRadius: 20,
    padding: 24,
    elevation: 5,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
  },
  walletHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  walletLabel: {
    fontSize: 14,
    color: "rgba(255, 255, 255, 0.8)",
    fontWeight: "500",
  },
  walletAmount: {
    fontSize: 40,
    fontWeight: "700",
    color: "#FFFFFF",
    marginBottom: 20,
  },
  walletFooter: {
    flexDirection: "row",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: "rgba(255, 255, 255, 0.2)",
    paddingTop: 16,
  },
  walletSubLabel: {
    fontSize: 12,
    color: "rgba(255, 255, 255, 0.7)",
    marginBottom: 4,
  },
  walletSubValue: {
    fontSize: 14,
    color: "#FFFFFF",
    fontWeight: "600",
  },
  statsSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
    gap: 12,
  },
  actionsSection: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 16,
    marginBottom: 24,
    gap: 12,
  },
  actionCard: {
    width: "48%",
    height: 120,
    borderRadius: 16,
    overflow: "hidden",
  },
  actionGradient: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    gap: 8,
  },
  actionLabel: {
    color: "#FFFFFF",
    fontSize: 12,
    fontWeight: "600",
  },
  tabsContainer: {
    flexDirection: "row",
    paddingHorizontal: 16,
    marginBottom: 20,
    gap: 8,
  },
  tabButton: {
    flex: 1,
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: "rgba(255, 255, 255, 0.5)",
    borderWidth: 1,
    borderColor: "#E2E8F0",
  },
  tabButtonActive: {
    backgroundColor: "#6366F1",
    borderColor: "#6366F1",
  },
  tabText: {
    textAlign: "center",
    fontSize: 12,
    fontWeight: "600",
    color: "#64748B",
  },
  tabTextActive: {
    color: "#FFFFFF",
  },
  transactionsSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  sectionTitle: {
    fontSize: 18,
    fontWeight: "700",
    color: "#1E293B",
    marginBottom: 12,
  },
  transactionCard: {
    marginBottom: 12,
  },
  transactionItem: {
    flexDirection: "row",
    alignItems: "center",
    padding: 12,
  },
  transactionIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "#F0F9FF",
    justifyContent: "center",
    alignItems: "center",
    marginRight: 12,
  },
  transactionMeta: {
    flex: 1,
  },
  transactionTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1E293B",
    marginBottom: 2,
  },
  transactionTime: {
    fontSize: 12,
    color: "#94A3B8",
  },
  transactionAmount: {
    fontSize: 14,
    fontWeight: "700",
  },
  offersSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  offerCard: {
    marginBottom: 12,
  },
  offerContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 12,
  },
  offerTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1E293B",
    marginBottom: 4,
  },
  offerDesc: {
    fontSize: 12,
    color: "#64748B",
  },
  offerRate: {
    fontSize: 18,
    fontWeight: "700",
    color: "#10B981",
  },
  rewardsSection: {
    paddingHorizontal: 16,
    marginBottom: 24,
  },
  rewardCard: {
    marginBottom: 12,
  },
  rewardContent: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: 12,
  },
  rewardTitle: {
    fontSize: 14,
    fontWeight: "600",
    color: "#1E293B",
    marginBottom: 4,
  },
  rewardDesc: {
    fontSize: 12,
    color: "#64748B",
  },
  emptyText: {
    textAlign: "center",
    color: "#94A3B8",
    fontSize: 14,
    paddingVertical: 16,
  },
});
