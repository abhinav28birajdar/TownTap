/**
 * SUBSCRIPTION & MEMBERSHIP SERVICE
 * Recurring subscriptions, membership tiers, auto-renewal
 */

export type SubscriptionStatus = 'active' | 'paused' | 'cancelled' | 'expired';
export type BillingCycle = 'weekly' | 'monthly' | 'quarterly' | 'yearly';

export interface SubscriptionPlan {
  id: string;
  businessId: string;
  name: string;
  description: string;
  category: string;
  billingCycle: BillingCycle;
  price: number;
  features: string[];
  discountPercentage?: number; // if billed yearly vs monthly
  maxUsers?: number;
  priority: number; // for sorting
  isActive: boolean;
  imageUrl?: string;
}

export interface Subscription {
  id: string;
  userId: string;
  planId: string;
  businessId: string;
  status: SubscriptionStatus;
  startDate: Date;
  nextBillingDate: Date;
  endDate?: Date;
  autoRenew: boolean;
  billingCycle: BillingCycle;
  price: number;
  totalPayments: number;
  totalSpent: number;
  cancelledAt?: Date;
  cancellationReason?: string;
  pausedUntil?: Date;
}

export interface SubscriptionPayment {
  id: string;
  subscriptionId: string;
  amount: number;
  currency: string;
  paymentMethod: string;
  status: 'success' | 'failed' | 'pending' | 'refunded';
  billingPeriodStart: Date;
  billingPeriodEnd: Date;
  paidAt: Date;
  nextRetryDate?: Date;
  failureReason?: string;
}

export interface MembershipBenefit {
  id: string;
  subscriptionId: string;
  type: 'discount' | 'free_delivery' | 'priority' | 'exclusive_access' | 'points_multiplier';
  value: number;
  description: string;
  expiresAt: Date;
  used: boolean;
}

class SubscriptionMembershipServiceClass {
  private plansCache = new Map<string, SubscriptionPlan[]>();
  private subscriptionsCache = new Map<string, Subscription[]>();
  private paymentsCache = new Map<string, SubscriptionPayment[]>();
  private benefitsCache = new Map<string, MembershipBenefit[]>();

  // PLANS
  async getSubscriptionPlans(businessId: string, category?: string): Promise<SubscriptionPlan[]> {
    if (this.plansCache.has(businessId)) {
      const plans = this.plansCache.get(businessId)!;
      return category ? plans.filter((p) => p.category === category) : plans;
    }

    try {
      const plans: SubscriptionPlan[] = [
        {
          id: 'plan_basic',
          businessId,
          name: 'Basic Membership',
          description: 'Essential benefits for regular customers',
          category: 'fitness',
          billingCycle: 'monthly',
          price: 999,
          features: ['5% Discount', 'Free water bottle', '10 class passes/month'],
          priority: 1,
          isActive: true,
        },
        {
          id: 'plan_pro',
          businessId,
          name: 'Pro Membership',
          description: 'Enhanced benefits with priority access',
          category: 'fitness',
          billingCycle: 'monthly',
          price: 1999,
          features: [
            '15% Discount',
            'Priority class booking',
            'Personal trainer consultation',
            '20 class passes/month',
            'Free nutrition plan',
          ],
          discountPercentage: 15,
          priority: 2,
          isActive: true,
        },
        {
          id: 'plan_premium',
          businessId,
          name: 'Premium Membership',
          description: 'Complete access with all benefits',
          category: 'fitness',
          billingCycle: 'monthly',
          price: 2999,
          features: [
            '20% Discount',
            'Unlimited class passes',
            '2 personal trainer sessions/month',
            'Priority booking',
            'Free nutrition + wellness plan',
            'Guest pass (2/month)',
          ],
          discountPercentage: 20,
          priority: 3,
          isActive: true,
        },
      ];

      this.plansCache.set(businessId, plans);
      return plans;
    } catch (error) {
      console.error('Failed to get subscription plans:', error);
      return [];
    }
  }

  // SUBSCRIPTIONS
  async createSubscription(
    userId: string,
    planId: string,
    businessId: string,
    billingCycle: BillingCycle,
    price: number,
    paymentMethodId?: string
  ): Promise<Subscription | null> {
    try {
      const subscription: Subscription = {
        id: `sub_${Date.now()}`,
        userId,
        planId,
        businessId,
        status: 'active',
        startDate: new Date(),
        nextBillingDate: this.calculateNextBillingDate(new Date(), billingCycle),
        autoRenew: true,
        billingCycle,
        price,
        totalPayments: 1,
        totalSpent: price,
      };

      const userSubs = this.subscriptionsCache.get(userId) || [];
      userSubs.push(subscription);
      this.subscriptionsCache.set(userId, userSubs);

      // Record first payment
      await this.recordPayment(subscription.id, price, 'monthly', 'success');

      // Award membership benefits
      await this.awardMembershipBenefits(subscription.id, planId);

      return subscription;
    } catch (error) {
      console.error('Failed to create subscription:', error);
      return null;
    }
  }

  async getUserSubscriptions(userId: string): Promise<Subscription[]> {
    try {
      return this.subscriptionsCache.get(userId) || [];
    } catch (error) {
      console.error('Failed to get user subscriptions:', error);
      return [];
    }
  }

  async getActiveSubscriptions(userId: string): Promise<Subscription[]> {
    try {
      const subscriptions = this.subscriptionsCache.get(userId) || [];
      return subscriptions.filter((s) => s.status === 'active');
    } catch (error) {
      console.error('Failed to get active subscriptions:', error);
      return [];
    }
  }

  async pauseSubscription(subscriptionId: string, pauseUntil: Date): Promise<boolean> {
    try {
      for (const [, subs] of this.subscriptionsCache) {
        const sub = subs.find((s) => s.id === subscriptionId);
        if (sub) {
          sub.status = 'paused';
          sub.pausedUntil = pauseUntil;
          return true;
        }
      }
      return false;
    } catch (error) {
      console.error('Failed to pause subscription:', error);
      return false;
    }
  }

  async resumeSubscription(subscriptionId: string): Promise<boolean> {
    try {
      for (const [, subs] of this.subscriptionsCache) {
        const sub = subs.find((s) => s.id === subscriptionId);
        if (sub) {
          sub.status = 'active';
          sub.pausedUntil = undefined;
          return true;
        }
      }
      return false;
    } catch (error) {
      console.error('Failed to resume subscription:', error);
      return false;
    }
  }

  async cancelSubscription(subscriptionId: string, reason?: string): Promise<boolean> {
    try {
      for (const [, subs] of this.subscriptionsCache) {
        const sub = subs.find((s) => s.id === subscriptionId);
        if (sub) {
          sub.status = 'cancelled';
          sub.cancelledAt = new Date();
          sub.cancellationReason = reason;
          sub.autoRenew = false;
          return true;
        }
      }
      return false;
    } catch (error) {
      console.error('Failed to cancel subscription:', error);
      return false;
    }
  }

  async updateAutoRenewal(subscriptionId: string, autoRenew: boolean): Promise<boolean> {
    try {
      for (const [, subs] of this.subscriptionsCache) {
        const sub = subs.find((s) => s.id === subscriptionId);
        if (sub) {
          sub.autoRenew = autoRenew;
          return true;
        }
      }
      return false;
    } catch (error) {
      console.error('Failed to update auto renewal:', error);
      return false;
    }
  }

  // PAYMENTS
  private async recordPayment(
    subscriptionId: string,
    amount: number,
    cycle: string,
    status: 'success' | 'failed' | 'pending' | 'refunded'
  ): Promise<SubscriptionPayment> {
    try {
      const now = new Date();
      const payment: SubscriptionPayment = {
        id: `payment_${Date.now()}`,
        subscriptionId,
        amount,
        currency: 'INR',
        paymentMethod: 'card',
        status,
        billingPeriodStart: now,
        billingPeriodEnd: this.calculateNextBillingDate(now, (cycle as any) || 'monthly'),
        paidAt: new Date(),
      };

      const payments = this.paymentsCache.get(subscriptionId) || [];
      payments.push(payment);
      this.paymentsCache.set(subscriptionId, payments);

      return payment;
    } catch (error) {
      console.error('Failed to record payment:', error);
      return null as any;
    }
  }

  async getSubscriptionPayments(subscriptionId: string): Promise<SubscriptionPayment[]> {
    try {
      return this.paymentsCache.get(subscriptionId) || [];
    } catch (error) {
      console.error('Failed to get subscription payments:', error);
      return [];
    }
  }

  async retryFailedPayment(paymentId: string): Promise<boolean> {
    try {
      for (const [, payments] of this.paymentsCache) {
        const payment = payments.find((p) => p.id === paymentId);
        if (payment && payment.status === 'failed') {
          payment.status = 'pending';
          payment.nextRetryDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
          return true;
        }
      }
      return false;
    } catch (error) {
      console.error('Failed to retry payment:', error);
      return false;
    }
  }

  // MEMBERSHIP BENEFITS
  private async awardMembershipBenefits(subscriptionId: string, planId: string): Promise<void> {
    try {
      // Based on plan, award benefits
      let benefits: string[] = [];

      if (planId === 'plan_basic') {
        benefits = ['discount_5', 'free_water_bottle'];
      } else if (planId === 'plan_pro') {
        benefits = ['discount_15', 'priority_booking', 'trainer_consultation'];
      } else if (planId === 'plan_premium') {
        benefits = ['discount_20', 'unlimited_classes', 'trainer_sessions', 'guest_pass'];
      }

      const expiryDate = new Date();
      expiryDate.setMonth(expiryDate.getMonth() + 1);

      for (const benefit of benefits) {
        const memberBenefit: MembershipBenefit = {
          id: `benefit_${Date.now()}`,
          subscriptionId,
          type: benefit as any,
          value: 1,
          description: benefit,
          expiresAt: expiryDate,
          used: false,
        };

        const benefits_list = this.benefitsCache.get(subscriptionId) || [];
        benefits_list.push(memberBenefit);
        this.benefitsCache.set(subscriptionId, benefits_list);
      }
    } catch (error) {
      console.error('Failed to award membership benefits:', error);
    }
  }

  async getMembershipBenefits(subscriptionId: string): Promise<MembershipBenefit[]> {
    try {
      const benefits = this.benefitsCache.get(subscriptionId) || [];
      return benefits.filter((b) => !b.used && b.expiresAt > new Date());
    } catch (error) {
      console.error('Failed to get membership benefits:', error);
      return [];
    }
  }

  // HELPERS
  private calculateNextBillingDate(startDate: Date, cycle: BillingCycle): Date {
    const next = new Date(startDate);

    switch (cycle) {
      case 'weekly':
        next.setDate(next.getDate() + 7);
        break;
      case 'monthly':
        next.setMonth(next.getMonth() + 1);
        break;
      case 'quarterly':
        next.setMonth(next.getMonth() + 3);
        break;
      case 'yearly':
        next.setFullYear(next.getFullYear() + 1);
        break;
    }

    return next;
  }

  clearCache(): void {
    this.plansCache.clear();
    this.subscriptionsCache.clear();
    this.paymentsCache.clear();
    this.benefitsCache.clear();
  }
}

export const subscriptionMembershipService = new SubscriptionMembershipServiceClass();
export { SubscriptionMembershipServiceClass };
