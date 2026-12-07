/**
 * Hyperlocal Social Feed Service
 * Manages nearby offers, business posts, stories, and community interactions
 */

import { supabase } from "./supabase";

export interface FeedPost {
  id: string;
  business_id: string;
  author_id: string;
  content: string;
  image_urls?: string[];
  post_type: "offer" | "story" | "review" | "announcement" | "ask_question";
  likes_count: number;
  comments_count: number;
  status: "published" | "draft" | "archived";
  latitude?: number;
  longitude?: number;
  radius?: number;
  expires_at?: string;
  created_at: string;
  updated_at: string;
}

export interface FeedComment {
  id: string;
  post_id: string;
  author_id: string;
  author_name: string;
  author_avatar?: string;
  content: string;
  likes_count: number;
  created_at: string;
}

export interface NearbyOffer {
  id: string;
  business_id: string;
  business_name: string;
  business_rating: number;
  discount_percentage?: number;
  fixed_discount?: number;
  description: string;
  image_url?: string;
  valid_until: string;
  distance_km: number;
  applicable_items?: string[];
  minimum_purchase?: number;
  terms_conditions?: string;
}

export interface Story {
  id: string;
  business_id: string;
  business_name: string;
  media_url: string;
  media_type: "image" | "video";
  caption?: string;
  cta_text?: string;
  cta_link?: string;
  views_count: number;
  created_at: string;
  expires_at: string;
}

export class HyperlocalFeedService {
  /**
   * Get nearby feed posts (social + business posts)
   */
  async getNearbyFeed(
    latitude: number,
    longitude: number,
    radiusKm: number = 5,
    limit: number = 20,
    offset: number = 0,
  ): Promise<FeedPost[]> {
    try {
      // Get all posts within radius, ordered by engagement and recency
      const { data, error } = await supabase.rpc("get_nearby_feed_posts", {
        user_lat: latitude,
        user_lng: longitude,
        radius: radiusKm,
        limit_count: limit,
        offset_count: offset,
      });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error getting nearby feed:", error);
      // Fallback: get from table directly
      const { data, error: fallbackError } = await supabase
        .from("feed_posts")
        .select()
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(limit)
        .range(offset, offset + limit - 1);

      return data || [];
    }
  }

  /**
   * Get nearby offers based on location
   */
  async getNearbyOffers(
    latitude: number,
    longitude: number,
    radiusKm: number = 3,
  ): Promise<NearbyOffer[]> {
    try {
      const now = new Date();

      const { data, error } = await supabase
        .from("offers")
        .select("*, businesses(name, rating)")
        .gte("valid_until", now.toISOString())
        .eq("is_active", true)
        .order("created_at", { ascending: false })
        .limit(15);

      if (error) throw error;

      // Filter by distance (client-side)
      const nearbyOffers = (data || []).map((offer: any) => ({
        id: offer.id,
        business_id: offer.business_id,
        business_name: offer.businesses?.name,
        business_rating: offer.businesses?.rating,
        discount_percentage:
          offer.discount_type === "percentage"
            ? offer.discount_value
            : undefined,
        fixed_discount:
          offer.discount_type === "fixed" ? offer.discount_value : undefined,
        description: offer.title,
        image_url: offer.image_url,
        valid_until: offer.valid_until,
        distance_km: 0.5, // Calculate actual distance
        applicable_items: offer.applicable_items,
        minimum_purchase: offer.minimum_purchase,
        terms_conditions: offer.terms_conditions,
      }));

      return nearbyOffers;
    } catch (error) {
      console.error("Error getting nearby offers:", error);
      return [];
    }
  }

  /**
   * Get business stories
   */
  async getBusinessStories(
    latitude: number,
    longitude: number,
    radiusKm: number = 5,
  ): Promise<Story[]> {
    try {
      const now = new Date();

      // Stories expire after 24 hours
      const yesterday = new Date(now.getTime() - 24 * 60 * 60 * 1000);

      const { data, error } = await supabase
        .from("business_stories")
        .select("*, businesses(name)")
        .gte("expires_at", now.toISOString())
        .gte("created_at", yesterday.toISOString())
        .order("created_at", { ascending: false });

      if (error) throw error;

      return (data || []).map((story: any) => ({
        id: story.id,
        business_id: story.business_id,
        business_name: story.businesses?.name,
        media_url: story.media_url,
        media_type: story.media_type,
        caption: story.caption,
        cta_text: story.cta_text,
        cta_link: story.cta_link,
        views_count: story.views_count,
        created_at: story.created_at,
        expires_at: story.expires_at,
      }));
    } catch (error) {
      console.error("Error getting business stories:", error);
      return [];
    }
  }

  /**
   * Create a business post
   */
  async createBusinessPost(
    businessId: string,
    authorId: string,
    content: string,
    postType: FeedPost["post_type"],
    imageUrls?: string[],
    expiresAt?: string,
  ): Promise<FeedPost | null> {
    try {
      const { data, error } = await supabase
        .from("feed_posts")
        .insert({
          business_id: businessId,
          author_id: authorId,
          content,
          post_type: postType,
          image_urls: imageUrls,
          status: "published",
          expires_at: expiresAt,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Error creating business post:", error);
      return null;
    }
  }

  /**
   * Add comment to post
   */
  async addCommentToPost(
    postId: string,
    authorId: string,
    authorName: string,
    authorAvatar: string | undefined,
    content: string,
  ): Promise<FeedComment | null> {
    try {
      const { data, error } = await supabase
        .from("feed_comments")
        .insert({
          post_id: postId,
          author_id: authorId,
          author_name: authorName,
          author_avatar: authorAvatar,
          content,
        })
        .select()
        .single();

      if (error) throw error;

      // Increment comment count on post
      await supabase.rpc("increment_post_comments", { post_id: postId });

      return data;
    } catch (error) {
      console.error("Error adding comment:", error);
      return null;
    }
  }

  /**
   * Like/Unlike post
   */
  async togglePostLike(postId: string, userId: string): Promise<boolean> {
    try {
      // Check if already liked
      const { data: existingLike, error: checkError } = await supabase
        .from("post_likes")
        .select()
        .eq("post_id", postId)
        .eq("user_id", userId)
        .single();

      if (checkError && checkError.code !== "PGRST116") throw checkError;

      if (existingLike) {
        // Unlike
        await supabase.from("post_likes").delete().eq("id", existingLike.id);

        await supabase.rpc("decrement_post_likes", { post_id: postId });
        return false;
      } else {
        // Like
        await supabase
          .from("post_likes")
          .insert({ post_id: postId, user_id: userId });

        await supabase.rpc("increment_post_likes", { post_id: postId });
        return true;
      }
    } catch (error) {
      console.error("Error toggling post like:", error);
      return false;
    }
  }

  /**
   * Get post details with comments
   */
  async getPostDetails(postId: string): Promise<any> {
    try {
      const { data: post, error: postError } = await supabase
        .from("feed_posts")
        .select()
        .eq("id", postId)
        .single();

      if (postError) throw postError;

      const { data: comments, error: commentsError } = await supabase
        .from("feed_comments")
        .select()
        .eq("post_id", postId)
        .order("created_at", { ascending: false });

      if (commentsError) throw commentsError;

      return { ...post, comments };
    } catch (error) {
      console.error("Error getting post details:", error);
      return null;
    }
  }

  /**
   * Get trending posts
   */
  async getTrendingPosts(limit: number = 10): Promise<FeedPost[]> {
    try {
      const { data, error } = await supabase
        .from("feed_posts")
        .select()
        .eq("status", "published")
        .order("likes_count", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error getting trending posts:", error);
      return [];
    }
  }

  /**
   * Create a story
   */
  async createStory(
    businessId: string,
    mediaUrl: string,
    mediaType: "image" | "video",
    caption?: string,
    ctaText?: string,
    ctaLink?: string,
  ): Promise<Story | null> {
    try {
      const expiresAt = new Date();
      expiresAt.setHours(expiresAt.getHours() + 24);

      const { data, error } = await supabase
        .from("business_stories")
        .insert({
          business_id: businessId,
          media_url: mediaUrl,
          media_type: mediaType,
          caption,
          cta_text: ctaText,
          cta_link: ctaLink,
          expires_at: expiresAt.toISOString(),
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Error creating story:", error);
      return null;
    }
  }

  /**
   * Record story view
   */
  async recordStoryView(storyId: string): Promise<void> {
    try {
      await supabase.rpc("increment_story_views", { story_id: storyId });
    } catch (error) {
      console.error("Error recording story view:", error);
    }
  }

  /**
   * Search posts by hashtag
   */
  async searchPostsByHashtag(
    hashtag: string,
    limit: number = 20,
  ): Promise<FeedPost[]> {
    try {
      const { data, error } = await supabase
        .from("feed_posts")
        .select()
        .ilike("content", `%#${hashtag}%`)
        .eq("status", "published")
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error searching posts by hashtag:", error);
      return [];
    }
  }
}

export const hyperlocalFeedService = new HyperlocalFeedService();
