/**
 * CONTENT MODERATION & QUALITY SERVICE
 * AI-powered content moderation, spam detection, quality checks
 */

export type ContentType = 'review' | 'comment' | 'post' | 'message' | 'image' | 'profile';
export type ModerationStatus = 'pending' | 'approved' | 'rejected' | 'flagged' | 'quarantine';

export interface ContentItem {
  id: string;
  userId: string;
  type: ContentType;
  content: string;
  mediaUrls?: string[];
  createdAt: Date;
  status: ModerationStatus;
  moderationScore?: number; // 0-100, higher = more likely inappropriate
  flagReason?: string;
  resolvedAt?: Date;
  resolvedBy?: string;
}

export interface ModerationRule {
  id: string;
  category: string;
  keyword: string;
  severity: 'low' | 'medium' | 'high';
  action: 'flag' | 'reject' | 'quarantine';
  active: boolean;
}

export interface UserQualityScore {
  userId: string;
  score: number; // 0-100
  reviewsContributed: number;
  helpfulVotes: number;
  unhelpfulVotes: number;
  suspiciousActivity: number;
  trustLevel: 'trusted' | 'normal' | 'suspicious' | 'banned';
}

export interface ModerationAction {
  id: string;
  contentId: string;
  userId: string;
  action: 'warning' | 'remove_content' | 'suspend' | 'ban';
  reason: string;
  duration?: number; // in days
  createdAt: Date;
}

class ContentModerationServiceClass {
  private contentCache = new Map<string, ContentItem>();
  private rulesCache = new Map<string, ModerationRule>();
  private userScoresCache = new Map<string, UserQualityScore>();
  private actionsCache = new Map<string, ModerationAction[]>();

  // CONTENT MODERATION
  async submitContent(
    userId: string,
    type: ContentType,
    content: string,
    mediaUrls?: string[]
  ): Promise<ContentItem> {
    try {
      // Scan content
      const score = await this.scanContent(content);

      const contentItem: ContentItem = {
        id: `content_${Date.now()}`,
        userId,
        type,
        content,
        mediaUrls,
        createdAt: new Date(),
        status: score > 75 ? 'quarantine' : score > 50 ? 'flagged' : 'approved',
        moderationScore: score,
      };

      this.contentCache.set(contentItem.id, contentItem);

      // Update user quality score
      await this.updateUserQualityScore(userId);

      return contentItem;
    } catch (error) {
      console.error('Failed to submit content:', error);
      return null as any;
    }
  }

  private async scanContent(content: string): Promise<number> {
    try {
      // Simple keyword matching
      const rules = Array.from(this.rulesCache.values());
      const lowerContent = content.toLowerCase();

      let score = 0;

      for (const rule of rules) {
        if (lowerContent.includes(rule.keyword.toLowerCase())) {
          const severityScore =
            rule.severity === 'high' ? 40 : rule.severity === 'medium' ? 20 : 5;
          score += severityScore;
        }
      }

      // Check content length (spam indicator)
      if (content.length < 5) score += 30;
      if (content.length > 5000) score += 15;

      // Check repetition (spam indicator)
      const words = content.split(' ');
      const uniqueWords = new Set(words);
      if (uniqueWords.size / words.length < 0.3) score += 25;

      return Math.min(score, 100);
    } catch (error) {
      console.error('Failed to scan content:', error);
      return 0;
    }
  }

  async reviewContent(
    contentId: string,
    approved: boolean,
    moderatorId: string,
    reason?: string
  ): Promise<boolean> {
    try {
      const content = this.contentCache.get(contentId);
      if (!content) return false;

      content.status = approved ? 'approved' : 'rejected';
      content.resolvedAt = new Date();
      content.resolvedBy = moderatorId;
      content.flagReason = reason;

      if (!approved) {
        // Record moderation action
        const action: ModerationAction = {
          id: `action_${Date.now()}`,
          contentId,
          userId: content.userId,
          action: 'remove_content',
          reason: reason || 'Policy violation',
          createdAt: new Date(),
        };

        const actions = this.actionsCache.get(content.userId) || [];
        actions.push(action);
        this.actionsCache.set(content.userId, actions);
      }

      return true;
    } catch (error) {
      console.error('Failed to review content:', error);
      return false;
    }
  }

  async getContentStatus(contentId: string): Promise<ContentItem | null> {
    try {
      return this.contentCache.get(contentId) || null;
    } catch (error) {
      console.error('Failed to get content status:', error);
      return null;
    }
  }

  // QUALITY SCORING
  async updateUserQualityScore(userId: string): Promise<UserQualityScore> {
    try {
      let score = this.userScoresCache.get(userId);

      if (!score) {
        score = {
          userId,
          score: 70,
          reviewsContributed: 0,
          helpfulVotes: 0,
          unhelpfulVotes: 0,
          suspiciousActivity: 0,
          trustLevel: 'normal',
        };
      }

      // Recalculate score
      let calculatedScore = 50; // base

      // Reviews (20 pts max)
      calculatedScore += Math.min(20, (score.reviewsContributed / 20) * 20);

      // Helpful votes (20 pts max)
      const helpfulRatio = score.helpfulVotes / (score.helpfulVotes + score.unhelpfulVotes + 1);
      calculatedScore += Math.min(20, helpfulRatio * 20);

      // Suspicious activity penalty (up to 30 pts)
      calculatedScore -= Math.min(30, score.suspiciousActivity * 5);

      score.score = Math.max(0, Math.min(100, calculatedScore));

      // Set trust level
      if (score.score >= 85) {
        score.trustLevel = 'trusted';
      } else if (score.score >= 60) {
        score.trustLevel = 'normal';
      } else if (score.score >= 40) {
        score.trustLevel = 'suspicious';
      } else {
        score.trustLevel = 'banned';
      }

      this.userScoresCache.set(userId, score);
      return score;
    } catch (error) {
      console.error('Failed to update user quality score:', error);
      return null as any;
    }
  }

  async getUserQualityScore(userId: string): Promise<UserQualityScore | null> {
    try {
      return this.userScoresCache.get(userId) || (await this.updateUserQualityScore(userId));
    } catch (error) {
      console.error('Failed to get user quality score:', error);
      return null;
    }
  }

  // MODERATION RULES
  async addModerationRule(
    category: string,
    keyword: string,
    severity: 'low' | 'medium' | 'high'
  ): Promise<ModerationRule> {
    try {
      const rule: ModerationRule = {
        id: `rule_${Date.now()}`,
        category,
        keyword,
        severity,
        action: severity === 'high' ? 'reject' : 'flag',
        active: true,
      };

      this.rulesCache.set(rule.id, rule);
      return rule;
    } catch (error) {
      console.error('Failed to add moderation rule:', error);
      return null as any;
    }
  }

  // MODERATION ACTIONS
  async recordModerationAction(
    contentId: string,
    userId: string,
    action: ModerationAction['action'],
    reason: string,
    duration?: number
  ): Promise<ModerationAction> {
    try {
      const modAction: ModerationAction = {
        id: `action_${Date.now()}`,
        contentId,
        userId,
        action,
        reason,
        duration,
        createdAt: new Date(),
      };

      const actions = this.actionsCache.get(userId) || [];
      actions.push(modAction);
      this.actionsCache.set(userId, actions);

      // If multiple actions, might ban user
      if (actions.length >= 3) {
        console.log(`User ${userId} may be eligible for suspension`);
      }

      return modAction;
    } catch (error) {
      console.error('Failed to record moderation action:', error);
      return null as any;
    }
  }

  async getUserModerationActions(userId: string): Promise<ModerationAction[]> {
    try {
      return this.actionsCache.get(userId) || [];
    } catch (error) {
      console.error('Failed to get user moderation actions:', error);
      return [];
    }
  }

  clearCache(): void {
    this.contentCache.clear();
    this.rulesCache.clear();
    this.userScoresCache.clear();
    this.actionsCache.clear();
  }
}

export const contentModerationService = new ContentModerationServiceClass();
export { ContentModerationServiceClass };
