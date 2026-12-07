/**
 * Community Features Service
 * Manages local community groups, discussions, and social interactions
 */

import { supabase } from "./supabase";

export interface CommunityGroup {
  id: string;
  name: string;
  description: string;
  category: string;
  members_count: number;
  image_url?: string;
  created_by: string;
  created_at: string;
  is_verified: boolean;
}

export interface CommunityPost {
  id: string;
  group_id: string;
  author_id: string;
  author_name: string;
  content: string;
  image_urls?: string[];
  likes_count: number;
  comments_count: number;
  created_at: string;
}

export interface Discussion {
  id: string;
  group_id: string;
  title: string;
  content: string;
  author_id: string;
  replies_count: number;
  helpful_count: number;
  created_at: string;
}

export class CommunityService {
  /**
   * Get nearby community groups
   */
  async getNearbyGroups(
    latitude: number,
    longitude: number,
    radiusKm: number = 10,
    limit: number = 10,
  ): Promise<CommunityGroup[]> {
    try {
      const { data, error } = await supabase
        .from("community_groups")
        .select()
        .order("members_count", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error getting nearby groups:", error);
      return [];
    }
  }

  /**
   * Join community group
   */
  async joinGroup(groupId: string, userId: string): Promise<boolean> {
    try {
      // Check if already member
      const { data: existing, error: checkError } = await supabase
        .from("group_members")
        .select()
        .eq("group_id", groupId)
        .eq("user_id", userId)
        .single();

      if (checkError && checkError.code !== "PGRST116") throw checkError;
      if (existing) return true; // Already member

      // Add to group
      const { error: insertError } = await supabase
        .from("group_members")
        .insert({ group_id: groupId, user_id: userId });

      if (insertError) throw insertError;

      // Increment members count
      await supabase.rpc("increment_group_members", { group_id: groupId });

      return true;
    } catch (error) {
      console.error("Error joining group:", error);
      return false;
    }
  }

  /**
   * Leave community group
   */
  async leaveGroup(groupId: string, userId: string): Promise<boolean> {
    try {
      const { error: deleteError } = await supabase
        .from("group_members")
        .delete()
        .eq("group_id", groupId)
        .eq("user_id", userId);

      if (deleteError) throw deleteError;

      // Decrement members count
      await supabase.rpc("decrement_group_members", { group_id: groupId });

      return true;
    } catch (error) {
      console.error("Error leaving group:", error);
      return false;
    }
  }

  /**
   * Get group feed
   */
  async getGroupFeed(
    groupId: string,
    limit: number = 20,
    offset: number = 0,
  ): Promise<CommunityPost[]> {
    try {
      const { data, error } = await supabase
        .from("community_posts")
        .select("*, profiles(name, avatar_url)")
        .eq("group_id", groupId)
        .order("created_at", { ascending: false })
        .range(offset, offset + limit - 1);

      if (error) throw error;

      return (data || []).map((post: any) => ({
        id: post.id,
        group_id: post.group_id,
        author_id: post.author_id,
        author_name: post.profiles?.name || "Anonymous",
        content: post.content,
        image_urls: post.image_urls,
        likes_count: post.likes_count,
        comments_count: post.comments_count,
        created_at: post.created_at,
      }));
    } catch (error) {
      console.error("Error getting group feed:", error);
      return [];
    }
  }

  /**
   * Create community post
   */
  async createCommunityPost(
    groupId: string,
    authorId: string,
    content: string,
    imageUrls?: string[],
  ): Promise<CommunityPost | null> {
    try {
      const { data, error } = await supabase
        .from("community_posts")
        .insert({
          group_id: groupId,
          author_id: authorId,
          content,
          image_urls: imageUrls,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Error creating community post:", error);
      return null;
    }
  }

  /**
   * Get discussions in group
   */
  async getGroupDiscussions(
    groupId: string,
    limit: number = 15,
  ): Promise<Discussion[]> {
    try {
      const { data, error } = await supabase
        .from("community_discussions")
        .select()
        .eq("group_id", groupId)
        .order("created_at", { ascending: false })
        .limit(limit);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error getting group discussions:", error);
      return [];
    }
  }

  /**
   * Start new discussion
   */
  async startDiscussion(
    groupId: string,
    authorId: string,
    title: string,
    content: string,
  ): Promise<Discussion | null> {
    try {
      const { data, error } = await supabase
        .from("community_discussions")
        .insert({
          group_id: groupId,
          author_id: authorId,
          title,
          content,
        })
        .select()
        .single();

      if (error) throw error;
      return data;
    } catch (error) {
      console.error("Error starting discussion:", error);
      return null;
    }
  }

  /**
   * Get trending topics in community
   */
  async getTrendingTopics(limit: number = 5): Promise<string[]> {
    try {
      const { data, error } = await supabase
        .from("community_posts")
        .select("content")
        .gte(
          "created_at",
          new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        );

      if (error) throw error;

      // Extract hashtags
      const hashtags = new Map<string, number>();
      (data || []).forEach((post: any) => {
        const matches = post.content.match(/#\w+/g) || [];
        matches.forEach((tag: string) => {
          hashtags.set(tag, (hashtags.get(tag) || 0) + 1);
        });
      });

      // Sort by frequency
      return Array.from(hashtags.entries())
        .sort((a, b) => b[1] - a[1])
        .slice(0, limit)
        .map(([tag]) => tag);
    } catch (error) {
      console.error("Error getting trending topics:", error);
      return [];
    }
  }

  /**
   * Get user's groups
   */
  async getUserGroups(userId: string): Promise<CommunityGroup[]> {
    try {
      const { data, error } = await supabase
        .from("group_members")
        .select("community_groups(*)")
        .eq("user_id", userId);

      if (error) throw error;

      return (data || []).map((item: any) => item.community_groups);
    } catch (error) {
      console.error("Error getting user groups:", error);
      return [];
    }
  }

  /**
   * Report inappropriate content
   */
  async reportContent(
    contentType: "post" | "discussion" | "comment",
    contentId: string,
    reason: string,
    reportedBy: string,
  ): Promise<boolean> {
    try {
      const { error } = await supabase.from("content_reports").insert({
        content_type: contentType,
        content_id: contentId,
        reason,
        reported_by: reportedBy,
        status: "pending",
      });

      if (error) throw error;
      return true;
    } catch (error) {
      console.error("Error reporting content:", error);
      return false;
    }
  }

  /**
   * Get moderation queue
   */
  async getModerationQueue(limit: number = 20): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from("content_reports")
        .select()
        .eq("status", "pending")
        .order("created_at", { ascending: true })
        .limit(limit);

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error getting moderation queue:", error);
      return [];
    }
  }
}

export const communityService = new CommunityService();
