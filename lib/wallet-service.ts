/**
 * Wallet & Cashback System
 * Manages user wallet, credits, cashback, and transactions
 */

import { supabase } from "./supabase";

export interface Wallet {
  id: string;
  user_id: string;
  balance: number;
  total_cashback: number;
  loyalty_points: number;
  status: "active" | "frozen" | "inactive";
  created_at: string;
  updated_at: string;
}

export interface WalletTransaction {
  id: string;
  wallet_id: string;
  amount: number;
  type: "credit" | "debit" | "cashback" | "refund";
  description: string;
  related_order_id?: string;
  created_at: string;
}

export interface CashbackRule {
  id: string;
  type: "percentage" | "fixed";
  value: number;
  min_purchase: number;
  category_id?: string;
  business_id?: string;
  max_cashback?: number;
  active: boolean;
}

export class WalletService {
  /**
   * Get user's wallet
   */
  async getWallet(userId: string): Promise<Wallet | null> {
    try {
      const { data, error } = await supabase
        .from("wallets")
        .select()
        .eq("user_id", userId)
        .single();

      if (error && error.code !== "PGRST116") throw error;
      return data || null;
    } catch (error) {
      console.error("Error getting wallet:", error);
      return null;
    }
  }

  /**
   * Create wallet for new user
   */
  async createWallet(userId: string): Promise<Wallet | null> {
    try {
      const { data, error } = await supabase
        .from("wallets")
        .insert({
          user_id: userId,
          balance: 0,
          total_cashback: 0,
          loyalty_points: 0,
          status: "active",
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Error creating wallet:", error);
      return null;
    }
  }

  /**
   * Add money to wallet
   */
  async addMoneyToWallet(
    userId: string,
    amount: number,
    paymentMethod: string,
  ): Promise<{ success: boolean; transaction?: WalletTransaction }> {
    try {
      const wallet = await this.getWallet(userId);
      if (!wallet) throw new Error("Wallet not found");

      // Add funds
      const { error: updateError } = await supabase
        .from("wallets")
        .update({ balance: wallet.balance + amount })
        .eq("id", wallet.id);

      if (updateError) throw updateError;

      // Record transaction
      const { data: transaction, error: txError } = await supabase
        .from("wallet_transactions")
        .insert({
          wallet_id: wallet.id,
          amount,
          type: "credit",
          description: `Money added via ${paymentMethod}`,
        })
        .select()
        .single();

      if (txError) throw txError;

      return { success: true, transaction };
    } catch (error) {
      console.error("Error adding money to wallet:", error);
      return { success: false };
    }
  }

  /**
   * Use wallet for payment
   */
  async useWalletForPayment(
    userId: string,
    amount: number,
    orderId: string,
  ): Promise<{ success: boolean; newBalance?: number }> {
    try {
      const wallet = await this.getWallet(userId);
      if (!wallet) throw new Error("Wallet not found");
      if (wallet.balance < amount) throw new Error("Insufficient balance");

      const newBalance = wallet.balance - amount;

      // Deduct from wallet
      const { error: updateError } = await supabase
        .from("wallets")
        .update({ balance: newBalance })
        .eq("id", wallet.id);

      if (updateError) throw updateError;

      // Record transaction
      await supabase.from("wallet_transactions").insert({
        wallet_id: wallet.id,
        amount,
        type: "debit",
        description: `Payment for order ${orderId}`,
        related_order_id: orderId,
      });

      return { success: true, newBalance };
    } catch (error) {
      console.error("Error using wallet for payment:", error);
      return { success: false };
    }
  }

  /**
   * Apply cashback to wallet
   */
  async applyCashback(
    userId: string,
    orderId: string,
    amount: number,
    reason: string,
  ): Promise<{ success: boolean; newCashbackBalance?: number }> {
    try {
      const wallet = await this.getWallet(userId);
      if (!wallet) throw new Error("Wallet not found");

      const newCashbackBalance = wallet.balance + amount;

      // Add cashback
      const { error: updateError } = await supabase
        .from("wallets")
        .update({
          balance: newCashbackBalance,
          total_cashback: wallet.total_cashback + amount,
        })
        .eq("id", wallet.id);

      if (updateError) throw updateError;

      // Record cashback transaction
      await supabase.from("wallet_transactions").insert({
        wallet_id: wallet.id,
        amount,
        type: "cashback",
        description: reason,
        related_order_id: orderId,
      });

      return { success: true, newCashbackBalance };
    } catch (error) {
      console.error("Error applying cashback:", error);
      return { success: false };
    }
  }

  /**
   * Calculate cashback for order
   */
  async calculateCashback(
    orderId: string,
    orderAmount: number,
    categoryId?: string,
    businessId?: string,
  ): Promise<number> {
    try {
      // Get applicable cashback rules
      const query = supabase
        .from("cashback_rules")
        .select()
        .eq("active", true)
        .gte("min_purchase", orderAmount);

      if (categoryId) {
        query.eq("category_id", categoryId);
      } else if (businessId) {
        query.eq("business_id", businessId);
      }

      const { data: rules, error } = await query;
      if (error) throw error;

      let maxCashback = 0;

      (rules || []).forEach((rule: CashbackRule) => {
        let cashback = 0;

        if (rule.type === "percentage") {
          cashback = (orderAmount * rule.value) / 100;
        } else {
          cashback = rule.value;
        }

        if (rule.max_cashback && cashback > rule.max_cashback) {
          cashback = rule.max_cashback;
        }

        maxCashback = Math.max(maxCashback, cashback);
      });

      return maxCashback;
    } catch (error) {
      console.error("Error calculating cashback:", error);
      return 0;
    }
  }

  /**
   * Get wallet transactions
   */
  async getWalletTransactions(
    userId: string,
    limit: number = 20,
    offset: number = 0,
  ): Promise<WalletTransaction[]> {
    try {
      const wallet = await this.getWallet(userId);
      if (!wallet) return [];

      const { data, error } = await supabase
        .from("wallet_transactions")
        .select()
        .eq("wallet_id", wallet.id)
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error getting wallet transactions:", error);
      return [];
    }
  }

  /**
   * Add loyalty points
   */
  async addLoyaltyPoints(userId: string, points: number) {
    try {
      const wallet = await this.getWallet(userId);
      if (!wallet) throw new Error("Wallet not found");

      const { error } = await supabase
        .from("wallets")
        .update({ loyalty_points: wallet.loyalty_points + points })
        .eq("id", wallet.id);

      if (error) throw error;

      return { success: true, newPoints: wallet.loyalty_points + points };
    } catch (error) {
      console.error("Error adding loyalty points:", error);
      return { success: false };
    }
  }

  /**
   * Redeem loyalty points
   */
  async redeemLoyaltyPoints(userId: string, points: number) {
    try {
      const wallet = await this.getWallet(userId);
      if (!wallet) throw new Error("Wallet not found");
      if (wallet.loyalty_points < points)
        throw new Error("Insufficient points");

      const creditAmount = points / 100; // 100 points = ₹1

      const { error: updateError } = await supabase
        .from("wallets")
        .update({
          loyalty_points: wallet.loyalty_points - points,
          balance: wallet.balance + creditAmount,
        })
        .eq("id", wallet.id);

      if (updateError) throw updateError;

      // Record transaction
      await supabase.from("wallet_transactions").insert({
        wallet_id: wallet.id,
        amount: creditAmount,
        type: "credit",
        description: `Redeemed ${points} loyalty points`,
      });

      return {
        success: true,
        newPoints: wallet.loyalty_points - points,
        creditAdded: creditAmount,
      };
    } catch (error) {
      console.error("Error redeeming loyalty points:", error);
      return { success: false };
    }
  }

  /**
   * Get referral code for user
   */
  async getReferralCode(userId: string): Promise<string | null> {
    try {
      const { data, error } = await supabase
        .from("user_referrals")
        .select("referral_code")
        .eq("user_id", userId)
        .single();

      if (error && error.code !== "PGRST116") throw error;
      return data?.referral_code || null;
    } catch (error) {
      console.error("Error getting referral code:", error);
      return null;
    }
  }

  /**
   * Apply referral code
   */
  async applyReferralCode(userId: string, referralCode: string) {
    try {
      // Get the referrer
      const { data: referrer, error: referrerError } = await supabase
        .from("user_referrals")
        .select("user_id")
        .eq("referral_code", referralCode)
        .single();

      if (referrerError) throw referrerError;
      if (!referrer) throw new Error("Invalid referral code");

      // Apply rewards
      await this.addLoyaltyPoints(userId, 500); // Give referrer ₹50 in points
      await this.addMoneyToWallet(userId, 100, "referral"); // Give new user ₹100

      return { success: true };
    } catch (error) {
      console.error("Error applying referral code:", error);
      return { success: false };
    }
  }
}

export const walletService = new WalletService();
