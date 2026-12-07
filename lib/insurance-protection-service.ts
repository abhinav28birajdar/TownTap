/**
 * INSURANCE & SERVICE PROTECTION SERVICE
 * Warranties, guarantees, protection plans, claims
 */

export type InsuranceType = 'product' | 'service' | 'delivery' | 'cashback';
export type ClaimStatus = 'submitted' | 'under_review' | 'approved' | 'rejected' | 'paid';

export interface ProtectionPlan {
  id: string;
  name: string;
  description: string;
  type: InsuranceType;
  coverageAmount: number;
  monthlyPremium: number;
  deductible: number;
  maxClaims: number; // claims per year
  active: boolean;
  features: string[];
}

export interface UserProtectionPlan {
  id: string;
  userId: string;
  planId: string;
  type: InsuranceType;
  startDate: Date;
  endDate?: Date;
  status: 'active' | 'inactive' | 'expired' | 'cancelled';
  monthlyPremium: number;
  coverageAmount: number;
  claimsUsed: number;
  maxClaims: number;
}

export interface Claim {
  id: string;
  userId: string;
  protectionPlanId: string;
  type: InsuranceType;
  claimAmount: number;
  description: string;
  evidence: Array<{
    type: 'image' | 'video' | 'document' | 'receipt';
    url: string;
  }>;
  submittedAt: Date;
  status: ClaimStatus;
  reviewedAt?: Date;
  reviewedBy?: string;
  approvedAmount?: number;
  rejectionReason?: string;
  paidAt?: Date;
}

export interface ProtectionAnalytics {
  totalPoliciesActive: number;
  totalCoverageAmount: number;
  claimsThisMonth: number;
  claimsPaid: number;
  approvalRate: number;
  averagePayoutTime: number; // in days
}

class InsuranceProtectionServiceClass {
  private plansCache = new Map<string, ProtectionPlan>();
  private userPlansCache = new Map<string, UserProtectionPlan[]>();
  private claimsCache = new Map<string, Claim>();

  // PROTECTION PLANS
  async getAvailablePlans(type?: InsuranceType): Promise<ProtectionPlan[]> {
    try {
      const plans: ProtectionPlan[] = [
        {
          id: 'plan_delivery_basic',
          name: 'Delivery Protection Basic',
          description: 'Basic protection against lost or damaged deliveries',
          type: 'delivery',
          coverageAmount: 2000,
          monthlyPremium: 99,
          deductible: 200,
          maxClaims: 3,
          active: true,
          features: ['Lost package coverage', '500 support calls/year'],
        },
        {
          id: 'plan_delivery_premium',
          name: 'Delivery Protection Premium',
          description: 'Premium protection with fast claims',
          type: 'delivery',
          coverageAmount: 5000,
          monthlyPremium: 249,
          deductible: 100,
          maxClaims: 6,
          active: true,
          features: ['Damaged package coverage', 'Lost package coverage', 'Priority claims (24hr)'],
        },
        {
          id: 'plan_service_guarantee',
          name: 'Service Guarantee',
          description: 'Money-back guarantee if service not satisfied',
          type: 'service',
          coverageAmount: 1000,
          monthlyPremium: 79,
          deductible: 0,
          maxClaims: 5,
          active: true,
          features: ['Money-back guarantee', '100% satisfaction or refund'],
        },
        {
          id: 'plan_cashback_protection',
          name: 'Cashback Protection',
          description: 'Protect your cashback earnings',
          type: 'cashback',
          coverageAmount: 5000,
          monthlyPremium: 199,
          deductible: 500,
          maxClaims: 2,
          active: true,
          features: ['Account takeover protection', 'Unauthorized transaction coverage'],
        },
      ];

      return type ? plans.filter((p) => p.type === type) : plans;
    } catch (error) {
      console.error('Failed to get protection plans:', error);
      return [];
    }
  }

  // USER PROTECTION PLANS
  async subscribeToPlan(userId: string, planId: string): Promise<UserProtectionPlan> {
    try {
      const plan = (await this.getAvailablePlans()).find((p) => p.id === planId);
      if (!plan) throw new Error('Plan not found');

      const userPlan: UserProtectionPlan = {
        id: `user_plan_${Date.now()}`,
        userId,
        planId,
        type: plan.type,
        startDate: new Date(),
        status: 'active',
        monthlyPremium: plan.monthlyPremium,
        coverageAmount: plan.coverageAmount,
        claimsUsed: 0,
        maxClaims: plan.maxClaims,
      };

      const userPlans = this.userPlansCache.get(userId) || [];
      userPlans.push(userPlan);
      this.userPlansCache.set(userId, userPlans);

      return userPlan;
    } catch (error) {
      console.error('Failed to subscribe to plan:', error);
      return null as any;
    }
  }

  async getUserProtectionPlans(userId: string): Promise<UserProtectionPlan[]> {
    try {
      return this.userPlansCache.get(userId) || [];
    } catch (error) {
      console.error('Failed to get user protection plans:', error);
      return [];
    }
  }

  async cancelProtectionPlan(protectionPlanId: string): Promise<boolean> {
    try {
      for (const [, plans] of this.userPlansCache) {
        const plan = plans.find((p) => p.id === protectionPlanId);
        if (plan) {
          plan.status = 'cancelled';
          return true;
        }
      }
      return false;
    } catch (error) {
      console.error('Failed to cancel plan:', error);
      return false;
    }
  }

  // CLAIMS
  async submitClaim(
    userId: string,
    protectionPlanId: string,
    type: InsuranceType,
    claimAmount: number,
    description: string,
    evidence?: Claim['evidence']
  ): Promise<Claim> {
    try {
      const claim: Claim = {
        id: `claim_${Date.now()}`,
        userId,
        protectionPlanId,
        type,
        claimAmount,
        description,
        evidence: evidence || [],
        submittedAt: new Date(),
        status: 'submitted',
      };

      this.claimsCache.set(claim.id, claim);

      // Auto-review within business hours (simulated)
      setTimeout(() => {
        this.reviewClaim(claim.id, 'auto-review', claimAmount * 0.9, undefined);
      }, Math.random() * 3600000);

      return claim;
    } catch (error) {
      console.error('Failed to submit claim:', error);
      return null as any;
    }
  }

  async getClaim(claimId: string): Promise<Claim | null> {
    try {
      return this.claimsCache.get(claimId) || null;
    } catch (error) {
      console.error('Failed to get claim:', error);
      return null;
    }
  }

  async getUserClaims(userId: string): Promise<Claim[]> {
    try {
      return Array.from(this.claimsCache.values()).filter((c) => c.userId === userId);
    } catch (error) {
      console.error('Failed to get user claims:', error);
      return [];
    }
  }

  async reviewClaim(
    claimId: string,
    reviewedBy: string,
    approvedAmount: number,
    rejectionReason?: string
  ): Promise<boolean> {
    try {
      const claim = this.claimsCache.get(claimId);
      if (!claim) return false;

      claim.status = rejectionReason ? 'rejected' : 'approved';
      claim.reviewedAt = new Date();
      claim.reviewedBy = reviewedBy;
      claim.rejectionReason = rejectionReason;

      if (!rejectionReason) {
        claim.approvedAmount = approvedAmount;
        claim.status = 'paid';
        claim.paidAt = new Date();
      }

      return true;
    } catch (error) {
      console.error('Failed to review claim:', error);
      return false;
    }
  }

  // ANALYTICS
  async getProtectionAnalytics(): Promise<ProtectionAnalytics> {
    try {
      const allUserPlans = Array.from(this.userPlansCache.values()).flat();
      const activePlans = allUserPlans.filter((p) => p.status === 'active');
      const totalCoverage = activePlans.reduce((sum, p) => sum + p.coverageAmount, 0);

      const claims = Array.from(this.claimsCache.values());
      const thisMonth = claims.filter((c) => {
        const claimMonth = new Date(c.submittedAt);
        const now = new Date();
        return claimMonth.getMonth() === now.getMonth() && claimMonth.getFullYear() === now.getFullYear();
      });

      const paidClaims = thisMonth.filter((c) => c.status === 'paid');
      const approvalRate = thisMonth.length > 0 ? (paidClaims.length / thisMonth.length) * 100 : 0;

      const payoutTimes = paidClaims.map((c) => {
        if (c.paidAt && c.submittedAt) {
          return (c.paidAt.getTime() - c.submittedAt.getTime()) / (1000 * 60 * 60 * 24);
        }
        return 0;
      });

      const avgPayoutTime = payoutTimes.length > 0 ? payoutTimes.reduce((a, b) => a + b) / payoutTimes.length : 0;

      return {
        totalPoliciesActive: activePlans.length,
        totalCoverageAmount: totalCoverage,
        claimsThisMonth: thisMonth.length,
        claimsPaid: paidClaims.length,
        approvalRate: Math.round(approvalRate),
        averagePayoutTime: Math.round(avgPayoutTime),
      };
    } catch (error) {
      console.error('Failed to get protection analytics:', error);
      return {
        totalPoliciesActive: 0,
        totalCoverageAmount: 0,
        claimsThisMonth: 0,
        claimsPaid: 0,
        approvalRate: 0,
        averagePayoutTime: 0,
      };
    }
  }

  clearCache(): void {
    this.plansCache.clear();
    this.userPlansCache.clear();
    this.claimsCache.clear();
  }
}

export const insuranceProtectionService = new InsuranceProtectionServiceClass();
export { InsuranceProtectionServiceClass };
