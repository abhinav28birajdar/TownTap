/*
  Clean barrel exports for lib/ - simplified to safe re-exports.
  NOTE: The original detailed typed exports were malformed. This file
  re-exports modules with `export * from` to restore compilation quickly.
  Further refinement can re-introduce precise named type exports.
*/

export { advancedBusinessInsightsService } from "./advanced-business-insights-service";
export type {
    CompetitiveAnalysis,
    CustomerSegmentAnalysis,
    PerformanceOptimization,
    SalesForecast
} from "./advanced-business-insights-service";
export * from "./advanced-notifications-service";
export * from "./advanced-ratings-service";
export * from "./advanced-search-service";
export * from "./ai-business-assistant";
export * from "./ai-recommendation-service";
export * from "./booking-reservation-service";
export * from "./business-analytics-service";
export * from "./community-service";
export * from "./content-moderation-service";
export * from "./favorites-wishlist-service";
export * from "./gamification-service";
export * from "./hyperlocal-feed-service";
export * from "./insurance-protection-service";
export * from "./marketing-promotions-service";
export * from "./multi-location-service";
export * from "./offline-first-service";
export * from "./queue-prediction-service";
export * from "./referral-affiliate-service";
export * from "./subscription-membership-service";
export * from "./wallet-service";

export * from "./advanced-utilities";

// Keep barrel minimal - add back fine-grained typed exports as needed.
