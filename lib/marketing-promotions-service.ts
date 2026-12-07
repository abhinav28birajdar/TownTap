/**
 * MARKETING & PROMOTIONS SERVICE
 * Campaigns, coupons, discounts, and promotional management
 */

export interface Campaign {
  id: string;
  name: string;
  businessId?: string; // null for platform-wide campaigns
  type: 'flash_sale' | 'seasonal' | 'referral' | 'category' | 'loyalty' | 'custom';
  title: string;
  description: string;
  imageUrl: string;
  startDate: Date;
  endDate: Date;
  budget?: number;
  spent: number;
  impressions: number;
  clicks: number;
  conversions: number;
  isActive: boolean;
  targetAudience?: {
    cities?: string[];
    categories?: string[];
    userTypes?: 'new' | 'returning' | 'all'[];
  };
}

export interface Coupon {
  id: string;
  code: string;
  campaignId: string;
  discountType: 'percentage' | 'fixed' | 'bogo'; // buy one get one
  discountValue: number;
  minOrderValue: number;
  maxDiscount?: number;
  usageLimit: number;
  usageCount: number;
  validFrom: Date;
  validTo: Date;
  applicableCategories: string[];
  applicableBusinesses: string[];
  isActive: boolean;
  termsAndConditions: string;
}

export interface PromotionalOffer {
  id: string;
  businessId: string;
  title: string;
  description: string;
  originalPrice: number;
  discountedPrice: number;
  discountPercentage: number;
  imageUrl: string;
  startDate: Date;
  endDate: Date;
  quantityAvailable: number;
  quantitySold: number;
  category: string;
  tags: string[];
  priority: number; // for sorting
}

export interface ABTest {
  id: string;
  name: string;
  campaignId: string;
  variants: Array<{
    id: string;
    name: string;
    title: string;
    description: string;
    imageUrl: string;
    trafficPercentage: number;
    conversions: number;
    impressions: number;
  }>;
  status: 'planning' | 'running' | 'completed';
  winner?: string;
  startDate?: Date;
  endDate?: Date;
}

class MarketingPromotionsServiceClass {
  private campaignsCache = new Map<string, Campaign>();
  private couponsCache = new Map<string, Coupon>();
  private offersCache = new Map<string, PromotionalOffer>();
  private abTestsCache = new Map<string, ABTest>();
  private userCouponUsageCache = new Map<string, { couponId: string; usedAt: Date }[]>();

  // CAMPAIGNS
  async createCampaign(campaignData: Omit<Campaign, 'id' | 'spent' | 'impressions' | 'clicks' | 'conversions'>) {
    try {
      const campaign: Campaign = {
        ...campaignData,
        id: `campaign_${Date.now()}`,
        spent: 0,
        impressions: 0,
        clicks: 0,
        conversions: 0,
      };

      this.campaignsCache.set(campaign.id, campaign);
      return campaign;
    } catch (error) {
      console.error('Failed to create campaign:', error);
      return null;
    }
  }

  async getCampaigns(filter?: { type?: string; businessId?: string }): Promise<Campaign[]> {
    try {
      let campaigns = Array.from(this.campaignsCache.values());

      if (filter?.type) {
        campaigns = campaigns.filter((c) => c.type === filter.type);
      }
      if (filter?.businessId) {
        campaigns = campaigns.filter((c) => c.businessId === filter.businessId || !c.businessId);
      }

      // Add demo campaigns
      const demoCampaigns: Campaign[] = [
        {
          id: 'camp1',
          name: 'Weekend Mega Sale',
          type: 'flash_sale',
          title: 'Up to 50% Off this Weekend',
          description: 'Shop during the mega sale weekend',
          imageUrl: 'https://...',
          startDate: new Date(),
          endDate: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000),
          spent: 125000,
          impressions: 450000,
          clicks: 32000,
          conversions: 8500,
          isActive: true,
          budget: 150000,
        },
        {
          id: 'camp2',
          name: 'Monsoon Special',
          type: 'seasonal',
          title: 'Prepare for Monsoon Season',
          description: 'Get everything you need for the rainy season',
          imageUrl: 'https://...',
          startDate: new Date(),
          endDate: new Date(Date.now() + 15 * 24 * 60 * 60 * 1000),
          spent: 85000,
          impressions: 320000,
          clicks: 18000,
          conversions: 3200,
          isActive: true,
          budget: 100000,
        },
      ];

      return [...campaigns, ...demoCampaigns];
    } catch (error) {
      console.error('Failed to get campaigns:', error);
      return [];
    }
  }

  async updateCampaignMetrics(
    campaignId: string,
    impressions: number,
    clicks: number,
    conversions: number
  ): Promise<boolean> {
    try {
      const campaign = this.campaignsCache.get(campaignId);
      if (campaign) {
        campaign.impressions += impressions;
        campaign.clicks += clicks;
        campaign.conversions += conversions;
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to update campaign metrics:', error);
      return false;
    }
  }

  // COUPONS
  async createCoupon(couponData: Omit<Coupon, 'id' | 'usageCount'>): Promise<Coupon> {
    try {
      const coupon: Coupon = {
        ...couponData,
        id: `coupon_${Date.now()}`,
        usageCount: 0,
      };

      this.couponsCache.set(coupon.id, coupon);
      return coupon;
    } catch (error) {
      console.error('Failed to create coupon:', error);
      return null as any;
    }
  }

  async validateCoupon(couponCode: string, orderValue: number): Promise<{ valid: boolean; discount: number; coupon?: Coupon }> {
    try {
      const coupon = Array.from(this.couponsCache.values()).find((c) => c.code === couponCode);

      if (!coupon) {
        return { valid: false, discount: 0 };
      }

      if (!coupon.isActive) {
        return { valid: false, discount: 0 };
      }

      if (new Date() < coupon.validFrom || new Date() > coupon.validTo) {
        return { valid: false, discount: 0 };
      }

      if (coupon.usageCount >= coupon.usageLimit) {
        return { valid: false, discount: 0 };
      }

      if (orderValue < coupon.minOrderValue) {
        return { valid: false, discount: 0 };
      }

      // Calculate discount
      let discount = 0;
      if (coupon.discountType === 'percentage') {
        discount = (orderValue * coupon.discountValue) / 100;
        if (coupon.maxDiscount) {
          discount = Math.min(discount, coupon.maxDiscount);
        }
      } else if (coupon.discountType === 'fixed') {
        discount = coupon.discountValue;
      }

      return { valid: true, discount, coupon };
    } catch (error) {
      console.error('Failed to validate coupon:', error);
      return { valid: false, discount: 0 };
    }
  }

  async applyCoupon(userId: string, couponCode: string): Promise<boolean> {
    try {
      const coupon = Array.from(this.couponsCache.values()).find((c) => c.code === couponCode);

      if (!coupon) return false;

      coupon.usageCount++;

      const userUsage = this.userCouponUsageCache.get(userId) || [];
      userUsage.push({ couponId: coupon.id, usedAt: new Date() });
      this.userCouponUsageCache.set(userId, userUsage);

      return true;
    } catch (error) {
      console.error('Failed to apply coupon:', error);
      return false;
    }
  }

  async getAvailableCoupons(userId: string): Promise<Coupon[]> {
    try {
      const now = new Date();
      const coupons = Array.from(this.couponsCache.values()).filter(
        (c) => c.isActive && c.validFrom <= now && c.validTo >= now && c.usageCount < c.usageLimit
      );

      // Add demo coupons
      const demoCoupons: Coupon[] = [
        {
          id: 'coup1',
          code: 'SAVE20',
          campaignId: 'camp1',
          discountType: 'percentage',
          discountValue: 20,
          minOrderValue: 500,
          usageLimit: 1000,
          usageCount: 342,
          validFrom: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
          validTo: new Date(Date.now() + 14 * 24 * 60 * 60 * 1000),
          applicableCategories: [],
          applicableBusinesses: [],
          isActive: true,
          termsAndConditions: 'Valid for first-time orders only',
        },
        {
          id: 'coup2',
          code: 'FLAT300',
          campaignId: 'camp1',
          discountType: 'fixed',
          discountValue: 300,
          minOrderValue: 1500,
          usageLimit: 500,
          usageCount: 189,
          validFrom: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000),
          validTo: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          applicableCategories: [],
          applicableBusinesses: [],
          isActive: true,
          termsAndConditions: 'Valid on orders above ₹1500',
        },
      ];

      return [...coupons, ...demoCoupons];
    } catch (error) {
      console.error('Failed to get available coupons:', error);
      return [];
    }
  }

  // PROMOTIONAL OFFERS
  async createOffer(offerData: Omit<PromotionalOffer, 'id' | 'quantitySold'>): Promise<PromotionalOffer> {
    try {
      const offer: PromotionalOffer = {
        ...offerData,
        id: `offer_${Date.now()}`,
        quantitySold: 0,
      };

      this.offersCache.set(offer.id, offer);
      return offer;
    } catch (error) {
      console.error('Failed to create offer:', error);
      return null as any;
    }
  }

  async getTrendingOffers(): Promise<PromotionalOffer[]> {
    try {
      const offers = Array.from(this.offersCache.values()).filter((o) => o.quantitySold > 0);

      // Add demo offers
      const demoOffers: PromotionalOffer[] = [
        {
          id: 'offer1',
          businessId: 'biz1',
          title: 'Fresh Margherita Pizza - 50% Off',
          description: 'Authentic Italian pizza made with fresh ingredients',
          originalPrice: 450,
          discountedPrice: 225,
          discountPercentage: 50,
          imageUrl: 'https://...',
          startDate: new Date(),
          endDate: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
          quantityAvailable: 200,
          quantitySold: 156,
          category: 'Food',
          tags: ['pizza', 'italian', 'vegetarian'],
          priority: 1,
        },
        {
          id: 'offer2',
          businessId: 'biz2',
          title: 'Hair Spa Package - 40% Off',
          description: 'Luxurious spa treatment with massage',
          originalPrice: 1200,
          discountedPrice: 720,
          discountPercentage: 40,
          imageUrl: 'https://...',
          startDate: new Date(),
          endDate: new Date(Date.now() + 5 * 24 * 60 * 60 * 1000),
          quantityAvailable: 50,
          quantitySold: 32,
          category: 'Salon',
          tags: ['spa', 'hair', 'wellness'],
          priority: 2,
        },
      ];

      return [...offers, ...demoOffers];
    } catch (error) {
      console.error('Failed to get trending offers:', error);
      return [];
    }
  }

  // A/B TESTING
  async createABTest(testData: Omit<ABTest, 'id' | 'winner'>): Promise<ABTest> {
    try {
      const test: ABTest = {
        ...testData,
        id: `test_${Date.now()}`,
      };

      this.abTestsCache.set(test.id, test);
      return test;
    } catch (error) {
      console.error('Failed to create A/B test:', error);
      return null as any;
    }
  }

  async getABTestResults(testId: string): Promise<ABTest | null> {
    try {
      return this.abTestsCache.get(testId) || null;
    } catch (error) {
      console.error('Failed to get A/B test results:', error);
      return null;
    }
  }

  clearCache(): void {
    this.campaignsCache.clear();
    this.couponsCache.clear();
    this.offersCache.clear();
    this.abTestsCache.clear();
    this.userCouponUsageCache.clear();
  }
}

export const marketingPromotionsService = new MarketingPromotionsServiceClass();
export { MarketingPromotionsServiceClass };
