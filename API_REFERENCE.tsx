/**
 * LOCALMART 3.0 - COMPLETE API REFERENCE
 * All services, methods, and signatures
 */

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * AI RECOMMENDATION SERVICE
 * ═══════════════════════════════════════════════════════════════════════════
 */

/**
 * AIRecommendationService
 * 
 * Main Purpose: AI-powered recommendations using user behavior analysis
 * Instance: aiRecommendationService (singleton)
 */

// METHOD: getPersonalizedRecommendations
/**
 * Get personalized business recommendations for a user
 * @param userId - User ID
 * @param latitude - User's current latitude
 * @param longitude - User's current longitude
 * @param limit - Max results (default: 10)
 * @returns Promise<Business[]>
 * 
 * FEATURES:
 * - Combines time-based, category-based, and trending businesses
 * - Geo-filters within ~5km
 * - Returns highest scoring businesses
 * - Updates user behavior log
 * 
 * RESPONSE:
 * {
 *   id: string,
 *   name: string,
 *   rating: number,
 *   distance: number,
 *   category: string,
 *   imageUrl: string,
 *   avgDeliveryTime: string,
 *   openNow: boolean,
 *   tags: string[],
 *   reviews: number
 * }[]
 */
async getPersonalizedRecommendations(userId: string, latitude: number, longitude: number, limit?: number): Promise<Business[]>

// METHOD: getTimeBasedRecommendations
/**
 * Get recommendations based on time of day
 * @param latitude - User's latitude
 * @param longitude - User's longitude
 * @param limit - Max results (default: 5)
 * @returns Promise<Business[]>
 * 
 * SMART LOGIC:
 * - 6-9 AM: Cafes, Bakeries (breakfast spots)
 * - 12-2 PM: Restaurants (lunch time)
 * - 6-9 PM: Restaurants, Bars (dinner & evening)
 * - 9 AM-5 PM: Services (salon, gym, laundry)
 * - Other hours: Mix of all categories
 */
async getTimeBasedRecommendations(latitude: number, longitude: number, limit?: number): Promise<Business[]>

// METHOD: getCategoryBasedRecommendations
/**
 * Get recommendations based on user's viewing history
 * @param userBehavior - User's behavior object
 * @param latitude - User's latitude
 * @param longitude - User's longitude
 * @param limit - Max results (default: 5)
 * @returns Promise<Business[]>
 */
async getCategoryBasedRecommendations(userBehavior: UserBehavior, latitude: number, longitude: number, limit?: number): Promise<Business[]>

// METHOD: getTrendingBusinesses
/**
 * Get trending/popular businesses nearby
 * @param latitude - User's latitude
 * @param longitude - User's longitude
 * @param limit - Max results (default: 10)
 * @returns Promise<Business[]>
 */
async getTrendingBusinesses(latitude: number, longitude: number, limit?: number): Promise<Business[]>

// METHOD: recordUserBehavior
/**
 * Record user action for behavior tracking
 * @param userId - User ID
 * @param action - Type of action (view_business, book_service, search, etc)
 * @param data - Additional data
 * @returns Promise<void>
 * 
 * ACTIONS TRACKED:
 * - view_business: User viewed a business profile
 * - view_category: User browsed a category
 * - book_service: User booked a service
 * - search: User searched for something
 * - click_offer: User clicked an offer
 * - add_to_cart: User added item to cart
 */
async recordUserBehavior(userId: string, action: string, data: Record<string, any>): Promise<void>

// METHOD: getSmartSearchSuggestions
/**
 * Get autocomplete suggestions with location awareness
 * @param query - Search query
 * @param latitude - User's latitude
 * @param longitude - User's longitude
 * @returns Promise<{businesses: Business[], categories: string[]}>
 */
async getSmartSearchSuggestions(query: string, latitude: number, longitude: number): Promise<{businesses: Business[], categories: string[]}>

// METHOD: getDemandPrediction
/**
 * Predict demand for a business over next 24h
 * @param businessId - Business ID
 * @returns Promise<{expectedDemand, averageDemand, demandLevel, suggestedStaffing}>
 * 
 * RESPONSE:
 * {
 *   expectedDemand: number (percentage),
 *   averageDemand: number,
 *   demandLevel: 'low' | 'medium' | 'high' | 'critical',
 *   suggestedStaffing: number
 * }
 */
async getDemandPrediction(businessId: string): Promise<DemandPrediction>

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * WALLET SERVICE
 * ═══════════════════════════════════════════════════════════════════════════
 */

/**
 * WalletService
 * Manages digital wallet, cashback, loyalty points, and referrals
 */

// METHOD: getWallet
/**
 * Get user's wallet info
 * @param userId - User ID
 * @returns Promise<Wallet | null>
 * 
 * RESPONSE:
 * {
 *   id: string,
 *   userId: string,
 *   balance: number (in rupees),
 *   cashbackBalance: number,
 *   loyaltyPoints: number,
 *   status: 'active' | 'frozen' | 'inactive',
 *   createdAt: Date,
 *   lastUpdated: Date,
 *   referralCode: string
 * }
 */
async getWallet(userId: string): Promise<Wallet | null>

// METHOD: createWallet
/**
 * Create new wallet for user
 * @param userId - User ID
 * @returns Promise<Wallet | null>
 */
async createWallet(userId: string): Promise<Wallet | null>

// METHOD: addMoneyToWallet
/**
 * Add money to wallet via payment method
 * @param userId - User ID
 * @param amount - Amount in rupees
 * @param paymentMethod - 'upi' | 'card' | 'netbanking' | 'stripe'
 * @returns Promise<{success: boolean, transaction?: WalletTransaction, newBalance?: number}>
 * 
 * PAYMENT METHODS:
 * - upi: Direct UPI transfer
 * - card: Credit/Debit card
 * - netbanking: Bank transfer
 * - stripe: International payment
 */
async addMoneyToWallet(userId: string, amount: number, paymentMethod: string): Promise<{success: boolean, transaction?: WalletTransaction, newBalance?: number}>

// METHOD: useWalletForPayment
/**
 * Use wallet balance for payment
 * @param userId - User ID
 * @param amount - Amount to deduct
 * @param orderId - Associated order ID
 * @returns Promise<{success: boolean, newBalance?: number}>
 * 
 * VALIDATIONS:
 * - Checks sufficient balance
 * - Validates amount > 0
 * - Links to order for tracking
 */
async useWalletForPayment(userId: string, amount: number, orderId: string): Promise<{success: boolean, newBalance?: number}>

// METHOD: applyCashback
/**
 * Apply cashback after order completion
 * @param userId - User ID
 * @param orderId - Order ID
 * @param amount - Order amount (for percentage calculation)
 * @param reason - Reason for cashback (offer, promotion, etc)
 * @returns Promise<{success: boolean, cashbackAmount?: number}>
 * 
 * AUTO-APPLIED:
 * - Percentage-based cashback (e.g., 10% off)
 * - Fixed cashback (e.g., ₹100)
 * - Category-specific rules
 * - Maximum caps enforced
 */
async applyCashback(userId: string, orderId: string, amount: number, reason: string): Promise<{success: boolean, cashbackAmount?: number}>

// METHOD: calculateCashback
/**
 * Calculate cashback for an order
 * @param orderId - Order ID
 * @param orderAmount - Order total amount
 * @param categoryId - (Optional) Category for category-specific rules
 * @param businessId - (Optional) Business for business-specific rules
 * @returns Promise<number> - Cashback amount
 * 
 * CALCULATION:
 * - Checks applicable rules
 * - Percentage-based: amount * (percentage / 100)
 * - Fixed: min(fixedAmount, maxCap)
 * - Returns 0 if no applicable rule
 */
async calculateCashback(orderId: string, orderAmount: number, categoryId?: string, businessId?: string): Promise<number>

// METHOD: getWalletTransactions
/**
 * Get wallet transaction history
 * @param userId - User ID
 * @param limit - Results limit (default: 50)
 * @param offset - Pagination offset (default: 0)
 * @returns Promise<WalletTransaction[]>
 * 
 * TRANSACTION TYPES:
 * - credit: Money added (UPI, card, etc)
 * - debit: Money spent
 * - cashback: Cashback earned
 * - refund: Payment refund
 * - points_redeemed: Points converted to credit
 */
async getWalletTransactions(userId: string, limit?: number, offset?: number): Promise<WalletTransaction[]>

// METHOD: addLoyaltyPoints
/**
 * Add loyalty points to user
 * @param userId - User ID
 * @param points - Points to add
 * @param reason - Reason (booking, referral, etc)
 * @returns Promise<{success: boolean, newPoints?: number}>
 */
async addLoyaltyPoints(userId: string, points: number, reason?: string): Promise<{success: boolean, newPoints?: number}>

// METHOD: redeemLoyaltyPoints
/**
 * Redeem loyalty points for wallet credit
 * @param userId - User ID
 * @param points - Points to redeem
 * @returns Promise<{success: boolean, newPoints?: number, creditAdded?: number}>
 * 
 * CONVERSION RATE:
 * - 100 loyalty points = ₹1 wallet credit
 * - Points never expire
 * - Minimum 100 points required
 */
async redeemLoyaltyPoints(userId: string, points: number): Promise<{success: boolean, newPoints?: number, creditAdded?: number}>

// METHOD: getReferralCode
/**
 * Get user's referral code
 * @param userId - User ID
 * @returns Promise<string | null>
 */
async getReferralCode(userId: string): Promise<string | null>

// METHOD: applyReferralCode
/**
 * Apply referral code for new user
 * @param userId - New user ID
 * @param referralCode - Referrer's code
 * @returns Promise<{success: boolean}>
 * 
 * REWARDS:
 * - Referrer: ₹50 (500 loyalty points)
 * - Referee: ₹100 wallet credit
 * - Both rewards credited instantly
 */
async applyReferralCode(userId: string, referralCode: string): Promise<{success: boolean}>

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * HYPERLOCAL FEED SERVICE
 * ═══════════════════════════════════════════════════════════════════════════
 */

/**
 * HyperlocalFeedService
 * Social feed with posts, offers, and stories
 */

// METHOD: getNearbyFeed
/**
 * Get social feed from nearby businesses
 * @param latitude - User's latitude
 * @param longitude - User's longitude
 * @param radiusKm - Search radius (default: 5)
 * @param limit - Results limit (default: 20)
 * @param offset - Pagination offset (default: 0)
 * @returns Promise<FeedPost[]>
 */
async getNearbyFeed(latitude: number, longitude: number, radiusKm?: number, limit?: number, offset?: number): Promise<FeedPost[]>

// METHOD: getNearbyOffers
/**
 * Get offers nearby
 * @param latitude - User's latitude
 * @param longitude - User's longitude
 * @param radiusKm - Search radius (default: 5)
 * @returns Promise<NearbyOffer[]>
 */
async getNearbyOffers(latitude: number, longitude: number, radiusKm?: number): Promise<NearbyOffer[]>

// METHOD: getBusinessStories
/**
 * Get 24-hour stories from nearby businesses
 * @param latitude - User's latitude
 * @param longitude - User's longitude
 * @param radiusKm - Search radius (default: 5)
 * @returns Promise<Story[]>
 * 
 * FEATURES:
 * - Auto-expire after 24 hours
 * - Like Instagram Stories
 * - Track view counts
 */
async getBusinessStories(latitude: number, longitude: number, radiusKm?: number): Promise<Story[]>

// METHOD: createBusinessPost
/**
 * Create social media post
 * @param businessId - Business ID
 * @param authorId - Author user ID
 * @param content - Post content
 * @param postType - 'announcement' | 'offer' | 'review' | 'question' | 'general'
 * @param imageUrls - Array of image URLs
 * @param expiresAt - Expiry time (optional)
 * @returns Promise<FeedPost | null>
 */
async createBusinessPost(businessId: string, authorId: string, content: string, postType: string, imageUrls?: string[], expiresAt?: Date): Promise<FeedPost | null>

// METHOD: addCommentToPost
/**
 * Add comment to feed post
 * @param postId - Post ID
 * @param authorId - Commenter ID
 * @param authorName - Commenter name
 * @param authorAvatar - Commenter avatar URL
 * @param content - Comment text
 * @returns Promise<FeedComment | null>
 */
async addCommentToPost(postId: string, authorId: string, authorName: string, authorAvatar: string, content: string): Promise<FeedComment | null>

// METHOD: togglePostLike
/**
 * Like or unlike a post
 * @param postId - Post ID
 * @param userId - User ID
 * @returns Promise<boolean> - true if liked, false if unliked
 */
async togglePostLike(postId: string, userId: string): Promise<boolean>

// METHOD: getPostDetails
/**
 * Get full post with comments
 * @param postId - Post ID
 * @returns Promise<{post: FeedPost, comments: FeedComment[]}>
 */
async getPostDetails(postId: string): Promise<{post: FeedPost, comments: FeedComment[]}>

// METHOD: getTrendingPosts
/**
 * Get trending posts
 * @param limit - Results limit (default: 10)
 * @returns Promise<FeedPost[]>
 */
async getTrendingPosts(limit?: number): Promise<FeedPost[]>

// METHOD: createStory
/**
 * Create a business story (24-hour expiry)
 * @param businessId - Business ID
 * @param mediaUrl - Image or video URL
 * @param mediaType - 'image' | 'video'
 * @param caption - Story caption
 * @param ctaText - Call-to-action text
 * @param ctaLink - CTA link
 * @returns Promise<Story | null>
 */
async createStory(businessId: string, mediaUrl: string, mediaType: string, caption?: string, ctaText?: string, ctaLink?: string): Promise<Story | null>

// METHOD: recordStoryView
/**
 * Record story view
 * @param storyId - Story ID
 * @returns Promise<void>
 */
async recordStoryView(storyId: string): Promise<void>

// METHOD: searchPostsByHashtag
/**
 * Search posts by hashtag
 * @param hashtag - Hashtag to search
 * @param limit - Results limit (default: 20)
 * @returns Promise<FeedPost[]>
 */
async searchPostsByHashtag(hashtag: string, limit?: number): Promise<FeedPost[]>

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * BUSINESS ANALYTICS SERVICE
 * ═══════════════════════════════════════════════════════════════════════════
 */

/**
 * BusinessAnalyticsService
 * Real-time business metrics and analytics
 */

// METHOD: getBusinessMetrics
/**
 * Get comprehensive business metrics
 * @param businessId - Business ID
 * @param days - Days to analyze (default: 30)
 * @returns Promise<BusinessMetrics | null>
 * 
 * RESPONSE:
 * {
 *   totalOrders: number,
 *   totalRevenue: number,
 *   avgOrderValue: number,
 *   totalCustomers: number,
 *   repeatingCustomers: number,
 *   customerRetentionRate: number,
 *   averageRating: number,
 *   totalReviews: number,
 *   peakHours: number[],
 *   topProducts: {name, count, revenue}[],
 *   topServices: {name, count, revenue}[],
 *   conversionRate: number
 * }
 */
async getBusinessMetrics(businessId: string, days?: number): Promise<BusinessMetrics | null>

// METHOD: getDailyReports
/**
 * Get daily breakdown
 * @param businessId - Business ID
 * @param days - Number of days (default: 30)
 * @returns Promise<DailyReport[]>
 * 
 * EACH REPORT:
 * {
 *   date: Date,
 *   orders: number,
 *   revenue: number,
 *   customers: number,
 *   avgOrderValue: number,
 *   topCategory: string
 * }
 */
async getDailyReports(businessId: string, days?: number): Promise<DailyReport[]>

// METHOD: getCustomerInsights
/**
 * Get high-value customer insights
 * @param businessId - Business ID
 * @param limit - Max results (default: 10)
 * @returns Promise<CustomerInsight[]>
 * 
 * INSIGHT:
 * {
 *   customerId: string,
 *   name: string,
 *   totalSpent: number,
 *   orderCount: number,
 *   avgOrderValue: number,
 *   daysSinceLastOrder: number,
 *   likelyToChurn: boolean,
 *   lifetimeValue: number,
 *   preferredCategory: string
 * }
 */
async getCustomerInsights(businessId: string, limit?: number): Promise<CustomerInsight[]>

// METHOD: getRevenueComparison
/**
 * Compare this month vs last month
 * @param businessId - Business ID
 * @returns Promise<{thisMonth: number, lastMonth: number, growth: number}>
 * 
 * RESPONSE:
 * {
 *   thisMonth: 145250,
 *   lastMonth: 120000,
 *   growth: 21.04  // percentage
 * }
 */
async getRevenueComparison(businessId: string): Promise<{thisMonth: number, lastMonth: number, growth: number}>

// METHOD: getPerformanceAlerts
/**
 * Get actionable performance alerts
 * @param businessId - Business ID
 * @returns Promise<string[]>
 * 
 * ALERT TYPES:
 * - Low rating alert (< 3.5 stars)
 * - Pending orders alert (> 24h)
 * - Low stock alert (< 5 units)
 * - Low revenue alert (vs average)
 * - High cancel rate alert
 */
async getPerformanceAlerts(businessId: string): Promise<string[]>

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * QUEUE PREDICTION SERVICE
 * ═══════════════════════════════════════════════════════════════════════════
 */

/**
 * QueuePredictionService
 * Real-time queue management
 */

// METHOD: getQueueMetrics
/**
 * Get current queue metrics
 * @param businessId - Business ID
 * @returns Promise<QueueMetrics | null>
 * 
 * RESPONSE:
 * {
 *   currentQueueLength: number,
 *   estimatedWaitMinutes: number,
 *   peakHours: number[],
 *   avgServiceTimeMinutes: number,
 *   occupancyRate: number, // percentage
 *   isBusy: boolean,
 *   staffAvailable: number,
 *   capacity: number
 * }
 */
async getQueueMetrics(businessId: string): Promise<QueueMetrics | null>

// METHOD: recordWaitTime
/**
 * Record wait time for analytics
 * @param businessId - Business ID
 * @param waitTimeMinutes - Actual wait
 * @param queueLength - Queue size
 * @param serviceTime - Service duration
 * @param staffAvailable - Staff count
 * @returns Promise<void>
 */
async recordWaitTime(businessId: string, waitTimeMinutes: number, queueLength: number, serviceTime: number, staffAvailable: number): Promise<void>

// METHOD: predictQueueEmptyTime
/**
 * Predict when queue will be empty
 * @param businessId - Business ID
 * @returns Promise<Date | null>
 */
async predictQueueEmptyTime(businessId: string): Promise<Date | null>

// METHOD: getQueueStatus
/**
 * Get queue status with message
 * @param businessId - Business ID
 * @returns Promise<{status: 'low'|'medium'|'high'|'critical', message: string}>
 * 
 * STATUS LEVELS:
 * - LOW: ≤10 mins wait
 * - MEDIUM: 11-30 mins
 * - HIGH: 31-60 mins
 * - CRITICAL: 60+ mins
 */
async getQueueStatus(businessId: string): Promise<{status: string, message: string}>

// METHOD: predictQueueForNext
/**
 * Predict queue for next N hours
 * @param businessId - Business ID
 * @param hours - Hours to predict (default: 4)
 * @returns Promise<Array>
 * 
 * EACH PREDICTION:
 * {
 *   hour: number,
 *   estimatedWaitMinutes: number,
 *   isPeakHour: boolean,
 *   confidence: 0-100
 * }
 */
async predictQueueForNext(businessId: string, hours?: number): Promise<any[]>

// METHOD: getQueuePosition
/**
 * Get user's position in queue
 * @param userId - User ID
 * @param businessId - Business ID
 * @returns Promise<number | null>
 */
async getQueuePosition(userId: string, businessId: string): Promise<number | null>

// METHOD: getStaffRequirementSuggestion
/**
 * Recommend staff based on current load
 * @param businessId - Business ID
 * @returns Promise<{currentStaff, suggestedStaff, reason} | null>
 */
async getStaffRequirementSuggestion(businessId: string): Promise<any | null>

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * DELIVERY TRACKING SERVICE
 * ═══════════════════════════════════════════════════════════════════════════
 */

/**
 * DeliveryTrackingService
 * Real-time delivery tracking and route optimization
 */

// METHOD: assignDelivery
/**
 * Assign order to delivery partner
 * @param orderId - Order ID
 * @param partnerID - Delivery partner ID
 * @returns Promise<DeliveryOrder | null>
 */
async assignDelivery(orderId: string, partnerID: string): Promise<DeliveryOrder | null>

// METHOD: updateDeliveryStatus
/**
 * Update delivery status
 * @param deliveryId - Delivery ID
 * @param status - Status (pending|assigned|picked_up|in_transit|delivered|failed)
 * @param notes - Optional update notes
 * @returns Promise<boolean>
 */
async updateDeliveryStatus(deliveryId: string, status: string, notes?: string): Promise<boolean>

// METHOD: trackDelivery
/**
 * Get real-time delivery tracking info
 * @param deliveryId - Delivery ID
 * @returns Promise<DeliveryOrder | null>
 * 
 * RESPONSE:
 * {
 *   deliveryId: string,
 *   status: string,
 *   currentLatitude: number,
 *   currentLongitude: number,
 *   destinationLatitude: number,
 *   destinationLongitude: number,
 *   etaMinutes: number,
 *   remainingDistance: number,
 *   driverName: string,
 *   driverRating: number,
 *   driverPhone: string,
 *   vehicleType: string,
 *   vehicleNumber: string
 * }
 */
async trackDelivery(deliveryId: string): Promise<DeliveryOrder | null>

// METHOD: getAvailableDeliveryPartners
/**
 * Get available partners nearby
 * @param latitude - User's latitude
 * @param longitude - User's longitude
 * @param radiusKm - Search radius
 * @param limit - Max results
 * @returns Promise<DeliveryPartner[]>
 */
async getAvailableDeliveryPartners(latitude: number, longitude: number, radiusKm: number, limit: number): Promise<DeliveryPartner[]>

// METHOD: updateDeliveryPartnerLocation
/**
 * Update partner's live location
 * @param partnerId - Partner ID
 * @param latitude - Current latitude
 * @param longitude - Current longitude
 * @returns Promise<boolean>
 */
async updateDeliveryPartnerLocation(partnerId: string, latitude: number, longitude: number): Promise<boolean>

// METHOD: optimizeDeliveryRoute
/**
 * Optimize delivery route
 * @param deliveryOrders - Array of delivery orders
 * @returns Promise<DeliveryRoute | null>
 * 
 * ALGORITHM: Nearest-neighbor for multi-stop optimization
 * RESPONSE: {totalDistance, totalTime, stops: []}
 */
async optimizeDeliveryRoute(deliveryOrders: any[]): Promise<DeliveryRoute | null>

// METHOD: getDeliveryHistory
/**
 * Get delivery status history
 * @param orderId - Order ID
 * @returns Promise<DeliveryStatusHistory[]>
 */
async getDeliveryHistory(orderId: string): Promise<DeliveryStatusHistory[]>

// METHOD: getDeliveryPartnerAnalytics
/**
 * Get partner's performance metrics
 * @param partnerId - Partner ID
 * @returns Promise<{analytics}>
 * 
 * RESPONSE:
 * {
 *   totalDeliveries: number,
 *   successfulDeliveries: number,
 *   failedDeliveries: number,
 *   successRate: number, // percentage
 *   averageDeliveryTimeMinutes: number,
 *   earningsThisMonth: number,
 *   rating: number,
 *   ordersThisMonth: number
 * }
 */
async getDeliveryPartnerAnalytics(partnerId: string): Promise<any>

// METHOD: generateDeliveryInvoice
/**
 * Generate delivery invoice
 * @param deliveryId - Delivery ID
 * @returns Promise<any>
 */
async generateDeliveryInvoice(deliveryId: string): Promise<any>

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * COMMUNITY SERVICE
 * ═══════════════════════════════════════════════════════════════════════════
 */

/**
 * CommunityService
 * Local community groups and discussions
 */

// METHOD: getNearbyGroups
/**
 * Discover nearby community groups
 * @param latitude - User's latitude
 * @param longitude - User's longitude
 * @param radiusKm - Search radius (default: 5)
 * @param limit - Max results (default: 20)
 * @returns Promise<CommunityGroup[]>
 */
async getNearbyGroups(latitude: number, longitude: number, radiusKm?: number, limit?: number): Promise<CommunityGroup[]>

// METHOD: joinGroup
/**
 * Join a community group
 * @param groupId - Group ID
 * @param userId - User ID
 * @returns Promise<boolean>
 */
async joinGroup(groupId: string, userId: string): Promise<boolean>

// METHOD: leaveGroup
/**
 * Leave a community group
 * @param groupId - Group ID
 * @param userId - User ID
 * @returns Promise<boolean>
 */
async leaveGroup(groupId: string, userId: string): Promise<boolean>

// METHOD: getGroupFeed
/**
 * Get community group feed
 * @param groupId - Group ID
 * @param limit - Max results
 * @param offset - Pagination offset
 * @returns Promise<CommunityPost[]>
 */
async getGroupFeed(groupId: string, limit?: number, offset?: number): Promise<CommunityPost[]>

// METHOD: createCommunityPost
/**
 * Create community group post
 * @param groupId - Group ID
 * @param authorId - Author ID
 * @param content - Post content
 * @param imageUrls - Optional images
 * @returns Promise<CommunityPost | null>
 */
async createCommunityPost(groupId: string, authorId: string, content: string, imageUrls?: string[]): Promise<CommunityPost | null>

// METHOD: getGroupDiscussions
/**
 * Get group discussions
 * @param groupId - Group ID
 * @param limit - Max results
 * @returns Promise<Discussion[]>
 */
async getGroupDiscussions(groupId: string, limit?: number): Promise<Discussion[]>

// METHOD: startDiscussion
/**
 * Start discussion in group
 * @param groupId - Group ID
 * @param authorId - Author ID
 * @param title - Discussion title
 * @param content - Discussion content
 * @returns Promise<Discussion | null>
 */
async startDiscussion(groupId: string, authorId: string, title: string, content: string): Promise<Discussion | null>

// METHOD: getTrendingTopics
/**
 * Get trending topics/hashtags
 * @param limit - Max results (default: 10)
 * @returns Promise<string[]>
 */
async getTrendingTopics(limit?: number): Promise<string[]>

// METHOD: getUserGroups
/**
 * Get user's group memberships
 * @param userId - User ID
 * @returns Promise<CommunityGroup[]>
 */
async getUserGroups(userId: string): Promise<CommunityGroup[]>

// METHOD: reportContent
/**
 * Report inappropriate content
 * @param contentType - 'post' | 'comment' | 'discussion'
 * @param contentId - Content ID
 * @param reason - Report reason
 * @param reportedBy - Reporter user ID
 * @returns Promise<boolean>
 */
async reportContent(contentType: string, contentId: string, reason: string, reportedBy: string): Promise<boolean>

// METHOD: getModerationQueue
/**
 * Get moderation queue (admin only)
 * @param limit - Max results
 * @returns Promise<ModerationItem[]>
 */
async getModerationQueue(limit?: number): Promise<ModerationItem[]>

/**
 * ═══════════════════════════════════════════════════════════════════════════
 * UTILITY MODULES
 * ═══════════════════════════════════════════════════════════════════════════
 */

// LocationUtils
LocationUtils.calculateDistance(lat1: number, lng1: number, lat2: number, lng2: number): number
LocationUtils.calculateBearing(lat1: number, lng1: number, lat2: number, lng2: number): number
LocationUtils.formatDistance(distanceKm: number): string

// PaymentUtils
PaymentUtils.formatCurrency(amount: number, currency?: string): string
PaymentUtils.calculateTax(amount: number, taxRate?: number): number
PaymentUtils.calculateDiscount(originalPrice: number, discountPercent: number): number
PaymentUtils.applyCoupon(amount: number, couponCode: string): {finalAmount: number, discount: number}

// TimeUtils
TimeUtils.formatTime(date: Date): string
TimeUtils.getBusinessHoursStatus(openTime: string, closeTime: string): {isOpen: boolean, opensIn?: string, closesIn?: string}
TimeUtils.estimateDeliveryTime(distanceKm: number, speedKmh?: number): number

// RatingUtils
RatingUtils.getRatingColor(rating: number): string
RatingUtils.getRatingLabel(rating: number): string
RatingUtils.calculateAverageRating(ratings: number[]): number
RatingUtils.getRatingDistribution(ratings: number[]): {oneStar, twoStar, threeStar, fourStar, fiveStar}

// SearchUtils
SearchUtils.fuzzySearch(query: string, items: any[], field?: string): any[]
SearchUtils.filterByCriteria(items: any[], criteria: object): any[]
SearchUtils.sortItems(items: any[], sortBy: string, order?: 'asc'|'desc'): any[]

// CacheManager
CacheManager.setCache(key: string, data: any, ttlMinutes?: number): void
CacheManager.getCache(key: string): any | null
CacheManager.clearCache(key?: string): void

// ValidationUtils
ValidationUtils.isValidEmail(email: string): boolean
ValidationUtils.isValidPhone(phone: string): boolean
ValidationUtils.isValidUPI(upiId: string): boolean
ValidationUtils.isValidPincode(pincode: string): boolean
ValidationUtils.getPasswordStrength(password: string): 'weak'|'medium'|'strong'

// ImageUtils
ImageUtils.getImageSize(imageUrl: string): Promise<{width, height}>
ImageUtils.formatImageUrl(url: string, width?: number, height?: number): string
ImageUtils.getPlaceholderColor(name: string): string

// ErrorHandler
ErrorHandler.formatErrorMessage(error: Error): string
ErrorHandler.retryWithBackoff(fn: Function, maxRetries?: number): Promise<any>

export const API_REFERENCE = 'Complete API reference for all LocalMart 3.0 services';
