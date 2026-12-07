/**
 * REFERRAL & AFFILIATE SERVICE
 * Referral programs, tracking, rewards, affiliate management
 */

export interface ReferralCode {
  id: string;
  userId: string; // referrer
  code: string;
  description: string;
  isActive: boolean;
  createdAt: Date;
  expiresAt?: Date;
  usageLimit?: number;
  usageCount: number;
  referralCount: number;
  totalRewards: number;
}

export interface ReferralTransaction {
  id: string;
  referrerId: string;
  refereeId: string;
  referralCode: string;
  transactionAmount: number;
  rewardAmount: number;
  rewardType: 'cashback' | 'credit' | 'discount';
  status: 'pending' | 'confirmed' | 'paid_out';
  createdAt: Date;
  confirmedAt?: Date;
  paidAt?: Date;
}

export interface AffiliateProfile {
  userId: string;
  affiliateId: string;
  tier: 'bronze' | 'silver' | 'gold' | 'platinum';
  status: 'active' | 'inactive' | 'suspended';
  totalReferrals: number;
  totalEarnings: number;
  pendingEarnings: number;
  commissionRate: number; // percentage
  joinedAt: Date;
  updatedAt: Date;
}

export interface ReferralReward {
  id: string;
  referralTransactionId: string;
  amount: number;
  currency: string;
  rewardType: 'cashback' | 'credit' | 'discount' | 'coupon';
  expiresAt?: Date;
  applied: boolean;
}

class ReferralAffiliateServiceClass {
  private referralCodesCache = new Map<string, ReferralCode>();
  private transactionsCache = new Map<string, ReferralTransaction>();
  private affiliatesCache = new Map<string, AffiliateProfile>();
  private rewardsCache = new Map<string, ReferralReward[]>();

  // REFERRAL CODES
  async generateReferralCode(userId: string, description?: string, expiresIn?: number): Promise<ReferralCode> {
    try {
      const code = this.generateUniqueCode();

      const referralCode: ReferralCode = {
        id: `ref_code_${Date.now()}`,
        userId,
        code,
        description: description || 'Personal referral code',
        isActive: true,
        createdAt: new Date(),
        expiresAt: expiresIn ? new Date(Date.now() + expiresIn * 24 * 60 * 60 * 1000) : undefined,
        usageCount: 0,
        referralCount: 0,
        totalRewards: 0,
      };

      this.referralCodesCache.set(referralCode.id, referralCode);
      return referralCode;
    } catch (error) {
      console.error('Failed to generate referral code:', error);
      return null as any;
    }
  }

  async validateReferralCode(code: string): Promise<{ valid: boolean; userId?: string; reward?: number }> {
    try {
      const referralCode = Array.from(this.referralCodesCache.values()).find((c) => c.code === code);

      if (!referralCode) {
        return { valid: false };
      }

      if (!referralCode.isActive) {
        return { valid: false };
      }

      if (referralCode.expiresAt && new Date() > referralCode.expiresAt) {
        return { valid: false };
      }

      if (referralCode.usageLimit && referralCode.usageCount >= referralCode.usageLimit) {
        return { valid: false };
      }

      return {
        valid: true,
        userId: referralCode.userId,
        reward: 200, // default reward
      };
    } catch (error) {
      console.error('Failed to validate referral code:', error);
      return { valid: false };
    }
  }

  async getUserReferralCode(userId: string): Promise<ReferralCode | null> {
    try {
      const codes = Array.from(this.referralCodesCache.values()).filter(
        (c) => c.userId === userId && c.isActive
      );

      return codes[0] || null;
    } catch (error) {
      console.error('Failed to get user referral code:', error);
      return null;
    }
  }

  async disableReferralCode(codeId: string): Promise<boolean> {
    try {
      const code = this.referralCodesCache.get(codeId);
      if (code) {
        code.isActive = false;
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to disable referral code:', error);
      return false;
    }
  }

  // REFERRAL TRANSACTIONS
  async recordReferral(referrerId: string, refereeId: string, referralCode: string): Promise<ReferralTransaction> {
    try {
      const transaction: ReferralTransaction = {
        id: `ref_txn_${Date.now()}`,
        referrerId,
        refereeId,
        referralCode,
        transactionAmount: 0, // to be updated after first purchase
        rewardAmount: 200,
        rewardType: 'cashback',
        status: 'pending',
        createdAt: new Date(),
      };

      this.transactionsCache.set(transaction.id, transaction);

      // Update referral code usage
      const code = Array.from(this.referralCodesCache.values()).find((c) => c.code === referralCode);
      if (code) {
        code.usageCount++;
        code.referralCount++;
      }

      // Update or create affiliate profile
      await this.updateAffiliateProfile(referrerId);

      return transaction;
    } catch (error) {
      console.error('Failed to record referral:', error);
      return null as any;
    }
  }

  async confirmReferral(transactionId: string, purchaseAmount: number): Promise<boolean> {
    try {
      const transaction = this.transactionsCache.get(transactionId);
      if (!transaction) return false;

      transaction.transactionAmount = purchaseAmount;
      transaction.status = 'confirmed';
      transaction.confirmedAt = new Date();

      // Award reward
      await this.awardReward(transaction);

      return true;
    } catch (error) {
      console.error('Failed to confirm referral:', error);
      return false;
    }
  }

  // REWARDS
  private async awardReward(transaction: ReferralTransaction): Promise<void> {
    try {
      const reward: ReferralReward = {
        id: `reward_${Date.now()}`,
        referralTransactionId: transaction.id,
        amount: transaction.rewardAmount,
        currency: 'INR',
        rewardType: transaction.rewardType,
        expiresAt: new Date(Date.now() + 365 * 24 * 60 * 60 * 1000),
        applied: false,
      };

      const rewards = this.rewardsCache.get(transaction.referrerId) || [];
      rewards.push(reward);
      this.rewardsCache.set(transaction.referrerId, rewards);
    } catch (error) {
      console.error('Failed to award reward:', error);
    }
  }

  async getUserRewards(userId: string): Promise<ReferralReward[]> {
    try {
      return this.rewardsCache.get(userId) || [];
    } catch (error) {
      console.error('Failed to get user rewards:', error);
      return [];
    }
  }

  async applyReward(userId: string, rewardId: string): Promise<boolean> {
    try {
      const rewards = this.rewardsCache.get(userId) || [];
      const reward = rewards.find((r) => r.id === rewardId);

      if (reward) {
        reward.applied = true;
        return true;
      }

      return false;
    } catch (error) {
      console.error('Failed to apply reward:', error);
      return false;
    }
  }

  async getTotalUnusedRewards(userId: string): Promise<number> {
    try {
      const rewards = this.rewardsCache.get(userId) || [];
      return rewards.filter((r) => !r.applied && (!r.expiresAt || r.expiresAt > new Date())).reduce((sum, r) => sum + r.amount, 0);
    } catch (error) {
      console.error('Failed to get total unused rewards:', error);
      return 0;
    }
  }

  // AFFILIATE PROFILES
  private async updateAffiliateProfile(userId: string): Promise<void> {
    try {
      let affiliate = this.affiliatesCache.get(userId);

      if (!affiliate) {
        affiliate = {
          userId,
          affiliateId: `aff_${Date.now()}`,
          tier: 'bronze',
          status: 'active',
          totalReferrals: 0,
          totalEarnings: 0,
          pendingEarnings: 0,
          commissionRate: 10,
          joinedAt: new Date(),
          updatedAt: new Date(),
        };
      }

      affiliate.totalReferrals++;
      affiliate.pendingEarnings += 200;
      affiliate.updatedAt = new Date();

      // Update tier based on performance
      if (affiliate.totalReferrals >= 50) {
        affiliate.tier = 'platinum';
        affiliate.commissionRate = 20;
      } else if (affiliate.totalReferrals >= 30) {
        affiliate.tier = 'gold';
        affiliate.commissionRate = 15;
      } else if (affiliate.totalReferrals >= 10) {
        affiliate.tier = 'silver';
        affiliate.commissionRate = 12;
      }

      this.affiliatesCache.set(userId, affiliate);
    } catch (error) {
      console.error('Failed to update affiliate profile:', error);
    }
  }

  async getAffiliateProfile(userId: string): Promise<AffiliateProfile | null> {
    try {
      if (this.affiliatesCache.has(userId)) {
        return this.affiliatesCache.get(userId) || null;
      }

      // Create default profile for demo
      const profile: AffiliateProfile = {
        userId,
        affiliateId: `aff_${Date.now()}`,
        tier: 'silver',
        status: 'active',
        totalReferrals: 12,
        totalEarnings: 2400,
        pendingEarnings: 400,
        commissionRate: 12,
        joinedAt: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000),
        updatedAt: new Date(),
      };

      this.affiliatesCache.set(userId, profile);
      return profile;
    } catch (error) {
      console.error('Failed to get affiliate profile:', error);
      return null;
    }
  }

  // HELPERS
  private generateUniqueCode(): string {
    return 'REF' + Math.random().toString(36).substring(2, 10).toUpperCase();
  }

  clearCache(): void {
    this.referralCodesCache.clear();
    this.transactionsCache.clear();
    this.affiliatesCache.clear();
    this.rewardsCache.clear();
  }
}

export const referralAffiliateService = new ReferralAffiliateServiceClass();
export { ReferralAffiliateServiceClass };
