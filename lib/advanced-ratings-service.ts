/**
 * ADVANCED RATINGS & REVIEWS SERVICE
 * Comprehensive review system with verified badges, categorized ratings
 */

export interface DetailedRating {
  quality: number; // 1-5
  service: number; // 1-5
  delivery: number; // 1-5
  value: number; // 1-5
  cleanliness?: number; // 1-5
  ambiance?: number; // 1-5
}

export interface Review {
  id: string;
  userId: string;
  businessId: string;
  orderId?: string;
  title: string;
  description: string;
  rating: number; // 1-5 overall
  detailedRatings: DetailedRating;
  photoUrls?: string[];
  videoUrl?: string;
  verified: boolean; // purchase verification
  helpful: number;
  unhelpful: number;
  responses: ReviewResponse[];
  createdAt: Date;
  updatedAt?: Date;
  status: 'published' | 'hidden' | 'removed' | 'flagged';
}

export interface ReviewResponse {
  id: string;
  reviewId: string;
  businessOwnerId: string;
  message: string;
  createdAt: Date;
}

export interface ReviewSummary {
  businessId: string;
  averageRating: number;
  totalReviews: number;
  verifiedReviews: number;
  ratingDistribution: Record<number, number>; // 1-5 star distribution
  detailedRatingAverage: DetailedRating;
  recentReviews: Review[];
  sentimentAnalysis: {
    positive: number;
    neutral: number;
    negative: number;
  };
}

export interface ReviewTrend {
  date: Date;
  averageRating: number;
  reviewCount: number;
  sentimentScore: number; // -1 to 1
}

class AdvancedRatingsServiceClass {
  private reviewsCache = new Map<string, Review>();
  private businessReviewsCache = new Map<string, string[]>(); // businessId -> reviewIds
  private summariesCache = new Map<string, ReviewSummary>();
  private trendsCache = new Map<string, ReviewTrend[]>();

  // CREATE REVIEWS
  async submitReview(
    userId: string,
    businessId: string,
    review: Omit<Review, 'id' | 'createdAt' | 'responses' | 'helpful' | 'unhelpful'>
  ): Promise<Review> {
    try {
      const completeReview: Review = {
        ...review,
        id: `review_${Date.now()}`,
        createdAt: new Date(),
        responses: [],
        helpful: 0,
        unhelpful: 0,
      };

      this.reviewsCache.set(completeReview.id, completeReview);

      // Add to business reviews list
      const businessReviews = this.businessReviewsCache.get(businessId) || [];
      businessReviews.push(completeReview.id);
      this.businessReviewsCache.set(businessId, businessReviews);

      // Update summary
      await this.updateReviewSummary(businessId);

      // Update trends
      await this.recordReviewTrend(businessId, completeReview);

      return completeReview;
    } catch (error) {
      console.error('Failed to submit review:', error);
      return null as any;
    }
  }

  async editReview(reviewId: string, updates: Partial<Review>): Promise<Review | null> {
    try {
      const review = this.reviewsCache.get(reviewId);
      if (!review) return null;

      Object.assign(review, updates, { updatedAt: new Date() });
      return review;
    } catch (error) {
      console.error('Failed to edit review:', error);
      return null;
    }
  }

  async deleteReview(reviewId: string): Promise<boolean> {
    try {
      const review = this.reviewsCache.get(reviewId);
      if (!review) return false;

      review.status = 'removed';
      return true;
    } catch (error) {
      console.error('Failed to delete review:', error);
      return false;
    }
  }

  // REVIEW HELPFULNESS
  async markHelpful(reviewId: string, helpful: boolean): Promise<boolean> {
    try {
      const review = this.reviewsCache.get(reviewId);
      if (!review) return false;

      if (helpful) {
        review.helpful++;
      } else {
        review.unhelpful++;
      }

      return true;
    } catch (error) {
      console.error('Failed to mark review helpful:', error);
      return false;
    }
  }

  // BUSINESS RESPONSES
  async respondToReview(reviewId: string, businessOwnerId: string, message: string): Promise<ReviewResponse | null> {
    try {
      const review = this.reviewsCache.get(reviewId);
      if (!review) return null;

      const response: ReviewResponse = {
        id: `response_${Date.now()}`,
        reviewId,
        businessOwnerId,
        message,
        createdAt: new Date(),
      };

      review.responses.push(response);
      return response;
    } catch (error) {
      console.error('Failed to respond to review:', error);
      return null;
    }
  }

  // REVIEW SUMMARIES
  private async updateReviewSummary(businessId: string): Promise<void> {
    try {
      const summary = await this.getReviewSummary(businessId);
      this.summariesCache.set(businessId, summary);
    } catch (error) {
      console.error('Failed to update review summary:', error);
    }
  }

  async getReviewSummary(businessId: string): Promise<ReviewSummary> {
    try {
      const reviewIds = this.businessReviewsCache.get(businessId) || [];
      const reviews = reviewIds
        .map((id) => this.reviewsCache.get(id))
        .filter((r) => r && r.status === 'published') as Review[];

      if (reviews.length === 0) {
        return {
          businessId,
          averageRating: 0,
          totalReviews: 0,
          verifiedReviews: 0,
          ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
          detailedRatingAverage: {
            quality: 0,
            service: 0,
            delivery: 0,
            value: 0,
          },
          recentReviews: [],
          sentimentAnalysis: { positive: 0, neutral: 0, negative: 0 },
        };
      }

      // Calculate distributions
      const ratingDistribution: Record<number, number> = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 };
      let qualitySum = 0,
        serviceSum = 0,
        deliverySum = 0,
        valueSum = 0;
      let positive = 0,
        neutral = 0,
        negative = 0;

      for (const review of reviews) {
        ratingDistribution[Math.round(review.rating)]++;
        qualitySum += review.detailedRatings.quality;
        serviceSum += review.detailedRatings.service;
        deliverySum += review.detailedRatings.delivery;
        valueSum += review.detailedRatings.value;

        if (review.rating >= 4) positive++;
        else if (review.rating <= 2) negative++;
        else neutral++;
      }

      const averageRating = reviews.reduce((sum, r) => sum + r.rating, 0) / reviews.length;

      return {
        businessId,
        averageRating: Math.round(averageRating * 10) / 10,
        totalReviews: reviews.length,
        verifiedReviews: reviews.filter((r) => r.verified).length,
        ratingDistribution,
        detailedRatingAverage: {
          quality: Math.round((qualitySum / reviews.length) * 10) / 10,
          service: Math.round((serviceSum / reviews.length) * 10) / 10,
          delivery: Math.round((deliverySum / reviews.length) * 10) / 10,
          value: Math.round((valueSum / reviews.length) * 10) / 10,
        },
        recentReviews: reviews.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime()).slice(0, 5),
        sentimentAnalysis: {
          positive: (positive / reviews.length) * 100,
          neutral: (neutral / reviews.length) * 100,
          negative: (negative / reviews.length) * 100,
        },
      };
    } catch (error) {
      console.error('Failed to get review summary:', error);
      return {
        businessId,
        averageRating: 0,
        totalReviews: 0,
        verifiedReviews: 0,
        ratingDistribution: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 },
        detailedRatingAverage: { quality: 0, service: 0, delivery: 0, value: 0 },
        recentReviews: [],
        sentimentAnalysis: { positive: 0, neutral: 0, negative: 0 },
      };
    }
  }

  // REVIEW FILTERS
  async getReviewsByRating(businessId: string, minRating: number, maxRating?: number): Promise<Review[]> {
    try {
      const reviewIds = this.businessReviewsCache.get(businessId) || [];
      return reviewIds
        .map((id) => this.reviewsCache.get(id))
        .filter((r) => r && r.status === 'published' && r.rating >= minRating && (!maxRating || r.rating <= maxRating)) as Review[];
    } catch (error) {
      console.error('Failed to get reviews by rating:', error);
      return [];
    }
  }

  async getVerifiedReviews(businessId: string): Promise<Review[]> {
    try {
      const reviewIds = this.businessReviewsCache.get(businessId) || [];
      return reviewIds
        .map((id) => this.reviewsCache.get(id))
        .filter((r) => r && r.status === 'published' && r.verified) as Review[];
    } catch (error) {
      console.error('Failed to get verified reviews:', error);
      return [];
    }
  }

  // TRENDS
  private async recordReviewTrend(businessId: string, review: Review): Promise<void> {
    try {
      const trends = this.trendsCache.get(businessId) || [];
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      let todayTrend = trends.find((t) => {
        const trendDate = new Date(t.date);
        trendDate.setHours(0, 0, 0, 0);
        return trendDate.getTime() === today.getTime();
      });

      if (!todayTrend) {
        todayTrend = {
          date: today,
          averageRating: review.rating,
          reviewCount: 1,
          sentimentScore: review.rating > 3 ? 1 : review.rating < 3 ? -1 : 0,
        };
        trends.push(todayTrend);
      } else {
        todayTrend.reviewCount++;
        todayTrend.averageRating = (todayTrend.averageRating + review.rating) / 2;
      }

      this.trendsCache.set(businessId, trends);
    } catch (error) {
      console.error('Failed to record review trend:', error);
    }
  }

  async getReviewTrends(businessId: string, days: number = 30): Promise<ReviewTrend[]> {
    try {
      const trends = this.trendsCache.get(businessId) || [];
      const cutoffDate = new Date();
      cutoffDate.setDate(cutoffDate.getDate() - days);

      return trends.filter((t) => t.date >= cutoffDate).sort((a, b) => a.date.getTime() - b.date.getTime());
    } catch (error) {
      console.error('Failed to get review trends:', error);
      return [];
    }
  }

  clearCache(): void {
    this.reviewsCache.clear();
    this.businessReviewsCache.clear();
    this.summariesCache.clear();
    this.trendsCache.clear();
  }
}

export const advancedRatingsService = new AdvancedRatingsServiceClass();
export { AdvancedRatingsServiceClass };
