/**
 * GAMIFICATION SERVICE
 * Badges, achievements, leaderboards, and engagement tracking
 */

export interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  earnedAt?: Date;
  progress?: number;
  maxProgress?: number;
}

export interface Achievement {
  id: string;
  userId: string;
  badgeId: string;
  unlockedAt: Date;
  progress: number;
}

export interface LeaderboardEntry {
  rank: number;
  userId: string;
  userName: string;
  avatar: string;
  points: number;
  badges: number;
  streak?: number;
  level?: number;
}

export interface UserLevel {
  level: number;
  name: string; // Bronze, Silver, Gold, Platinum, Diamond
  minPoints: number;
  benefits: string[];
  discountPercentage: number;
}

export interface DailyChallenge {
  id: string;
  title: string;
  description: string;
  icon: string;
  reward: number; // points
  progress: number;
  target: number;
  completed: boolean;
  completedAt?: Date;
}

export interface Streak {
  userId: string;
  currentStreak: number;
  longestStreak: number;
  lastActivityDate: Date;
  streakMultiplier: number; // Bonus points for streak
}

class GamificationServiceClass {
  private badgesCache = new Map<string, Badge[]>();
  private leaderboardCache = new Map<string, LeaderboardEntry[]>();
  private dailyChallengesCache = new Map<string, DailyChallenge[]>();

  // BADGES & ACHIEVEMENTS
  async getUserBadges(userId: string): Promise<Badge[]> {
    if (this.badgesCache.has(userId)) {
      return this.badgesCache.get(userId) || [];
    }

    try {
      // Get user's earned badges from Supabase
      // For now, return demo data
      const badges: Badge[] = [
        {
          id: 'first_order',
          name: 'First Order',
          description: 'Complete your first order',
          icon: '🎉',
          rarity: 'common',
          earnedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        },
        {
          id: 'loyal_customer',
          name: 'Loyal Customer',
          description: 'Make 10 orders',
          icon: '❤️',
          rarity: 'rare',
          earnedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
        },
        {
          id: 'reviewer',
          name: 'Helpful Reviewer',
          description: 'Write 5 helpful reviews',
          icon: '⭐',
          rarity: 'epic',
          earnedAt: new Date(Date.now() - 2 * 24 * 60 * 60 * 1000),
        },
        {
          id: 'referrer',
          name: 'Super Referrer',
          description: 'Refer 3 successful users',
          icon: '🚀',
          rarity: 'epic',
          progress: 2,
          maxProgress: 3,
        },
        {
          id: 'speedster',
          name: 'Speed Runner',
          description: 'Complete 5 orders in one day',
          icon: '⚡',
          rarity: 'rare',
          progress: 3,
          maxProgress: 5,
        },
      ];

      this.badgesCache.set(userId, badges);
      return badges;
    } catch (error) {
      console.error('Failed to get user badges:', error);
      return [];
    }
  }

  async unlockBadge(userId: string, badgeId: string): Promise<boolean> {
    try {
      // Call Supabase to unlock badge
      // Emit event for notification
      // Return success
      const badges = this.badgesCache.get(userId) || [];
      const badge = badges.find((b) => b.id === badgeId);
      if (badge && !badge.earnedAt) {
        badge.earnedAt = new Date();
        this.badgesCache.set(userId, badges);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to unlock badge:', error);
      return false;
    }
  }

  async recordAchievementProgress(
    userId: string,
    achievementId: string,
    progress: number
  ): Promise<void> {
    try {
      // Update achievement progress
      // Check if unlocked
      // Cache update
    } catch (error) {
      console.error('Failed to record achievement progress:', error);
    }
  }

  // LEADERBOARDS
  async getLeaderboard(type: 'global' | 'weekly' | 'city', limit: number = 50): Promise<LeaderboardEntry[]> {
    if (this.leaderboardCache.has(type)) {
      return this.leaderboardCache.get(type)?.slice(0, limit) || [];
    }

    try {
      // Fetch from Supabase with ranking
      const leaderboard: LeaderboardEntry[] = [
        {
          rank: 1,
          userId: 'user1',
          userName: 'Priya Singh',
          avatar: '👤',
          points: 15750,
          badges: 12,
          streak: 45,
          level: 5,
        },
        {
          rank: 2,
          userId: 'user2',
          userName: 'Amit Kumar',
          avatar: '👤',
          points: 14200,
          badges: 10,
          streak: 32,
          level: 5,
        },
        {
          rank: 3,
          userId: 'user3',
          userName: 'Serena Patel',
          avatar: '👤',
          points: 13890,
          badges: 9,
          streak: 28,
          level: 4,
        },
        {
          rank: 4,
          userId: 'user4',
          userName: 'Rajesh Nair',
          avatar: '👤',
          points: 12450,
          badges: 8,
          streak: 21,
          level: 4,
        },
        {
          rank: 5,
          userId: 'user5',
          userName: 'Neha Gupta',
          avatar: '👤',
          points: 11200,
          badges: 7,
          streak: 15,
          level: 3,
        },
      ];

      this.leaderboardCache.set(type, leaderboard);
      return leaderboard.slice(0, limit);
    } catch (error) {
      console.error('Failed to fetch leaderboard:', error);
      return [];
    }
  }

  async getUserRank(userId: string, type: 'global' | 'weekly' | 'city' = 'global'): Promise<number> {
    try {
      const leaderboard = await this.getLeaderboard(type, 10000);
      const user = leaderboard.find((entry) => entry.userId === userId);
      return user?.rank || 0;
    } catch (error) {
      console.error('Failed to get user rank:', error);
      return 0;
    }
  }

  // USER LEVEL SYSTEM
  async getUserLevel(userId: string): Promise<UserLevel> {
    try {
      // Get user's points
      // Calculate level based on points
      // Return level with benefits

      const levels: UserLevel[] = [
        {
          level: 1,
          name: 'Bronze',
          minPoints: 0,
          benefits: ['Basic access'],
          discountPercentage: 0,
        },
        {
          level: 2,
          name: 'Silver',
          minPoints: 1000,
          benefits: ['2% cashback', 'Priority support'],
          discountPercentage: 2,
        },
        {
          level: 3,
          name: 'Gold',
          minPoints: 5000,
          benefits: ['5% cashback', 'VIP support', 'Free delivery'],
          discountPercentage: 5,
        },
        {
          level: 4,
          name: 'Platinum',
          minPoints: 15000,
          benefits: ['10% cashback', 'VIP support', 'Free delivery', 'Exclusive deals'],
          discountPercentage: 10,
        },
        {
          level: 5,
          name: 'Diamond',
          minPoints: 30000,
          benefits: ['15% cashback', '24/7 concierge', 'Free delivery', 'Exclusive early access'],
          discountPercentage: 15,
        },
      ];

      // For demo, return Platinum
      return levels[3];
    } catch (error) {
      console.error('Failed to get user level:', error);
      return { level: 1, name: 'Bronze', minPoints: 0, benefits: [], discountPercentage: 0 };
    }
  }

  // DAILY CHALLENGES
  async getDailyChallenges(userId: string): Promise<DailyChallenge[]> {
    if (this.dailyChallengesCache.has(userId)) {
      return this.dailyChallengesCache.get(userId) || [];
    }

    try {
      const today = new Date().toDateString();

      const challenges: DailyChallenge[] = [
        {
          id: `daily_order_${today}`,
          title: 'Make a Purchase',
          description: 'Place your first order today',
          icon: '🛍️',
          reward: 50,
          progress: 1,
          target: 1,
          completed: true,
          completedAt: new Date(),
        },
        {
          id: `daily_review_${today}`,
          title: 'Leave a Review',
          description: 'Write a review for a recent order',
          icon: '⭐',
          reward: 100,
          progress: 0,
          target: 1,
          completed: false,
        },
        {
          id: `daily_social_${today}`,
          title: 'Social Engagement',
          description: 'Like or comment on 3 posts',
          icon: '👍',
          reward: 75,
          progress: 1,
          target: 3,
          completed: false,
        },
        {
          id: `daily_share_${today}`,
          title: 'Share with Friends',
          description: 'Share an offer with a friend',
          icon: '📤',
          reward: 125,
          progress: 0,
          target: 1,
          completed: false,
        },
      ];

      this.dailyChallengesCache.set(userId, challenges);
      return challenges;
    } catch (error) {
      console.error('Failed to get daily challenges:', error);
      return [];
    }
  }

  async completeDailyChallenge(userId: string, challengeId: string): Promise<number> {
    try {
      // Mark challenge as complete
      // Award points
      const challenges = this.dailyChallengesCache.get(userId) || [];
      const challenge = challenges.find((c) => c.id === challengeId);
      if (challenge) {
        challenge.completed = true;
        challenge.completedAt = new Date();
        return challenge.reward;
      }
      return 0;
    } catch (error) {
      console.error('Failed to complete daily challenge:', error);
      return 0;
    }
  }

  // STREAK TRACKING
  async getUserStreak(userId: string): Promise<Streak> {
    try {
      // Get user's current and longest streaks
      return {
        userId,
        currentStreak: 12,
        longestStreak: 28,
        lastActivityDate: new Date(),
        streakMultiplier: 1.5,
      };
    } catch (error) {
      console.error('Failed to get user streak:', error);
      return {
        userId,
        currentStreak: 0,
        longestStreak: 0,
        lastActivityDate: new Date(),
        streakMultiplier: 1,
      };
    }
  }

  async recordActivity(userId: string, activityType: string): Promise<void> {
    try {
      // Record user activity
      // Update streak
      // Award points based on activity
      // Check daily challenges
      // Cache update
    } catch (error) {
      console.error('Failed to record activity:', error);
    }
  }

  clearCache(): void {
    this.badgesCache.clear();
    this.leaderboardCache.clear();
    this.dailyChallengesCache.clear();
  }
}

export const gamificationService = new GamificationServiceClass();
export { GamificationServiceClass };
