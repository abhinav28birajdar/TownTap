/**
 * TRUST & SAFETY SERVICE
 * User verification, safety measures, fraud detection
 */

export type VerificationStatus = 'unverified' | 'pending' | 'verified' | 'rejected';

export interface UserVerification {
  userId: string;
  status: VerificationStatus;
  documentType: string; // 'aadhar', 'driver_license', 'pan', 'business_reg'
  documentNumber: string;
  verifiedAt?: Date;
  expiresAt?: Date;
  verificationScore: number; // 0-100
}

export interface SafetyReport {
  id: string;
  reporterId: string;
  reportedUserId: string;
  businessId?: string;
  type: 'fraud' | 'abuse' | 'harassment' | 'safety' | 'product' | 'other';
  description: string;
  evidence?: string[]; // URLs to images/documents
  createdAt: Date;
  status: 'reported' | 'investigating' | 'resolved' | 'dismissed';
  resolution?: string;
}

export interface FraudIndicator {
  userId: string;
  type: string; // 'multiple_disputes', 'chargebacks', 'fake_reviews', 'location_mismatch'
  severity: 'low' | 'medium' | 'high';
  detectedAt: Date;
  details: Record<string, any>;
}

export interface TrustScore {
  userId: string;
  score: number; // 0-100
  breakdown: {
    verificationScore: number;
    transactionHistoryScore: number;
    reviewHistoryScore: number;
    reportHistoryScore: number;
    paymentHistoryScore: number;
  };
  updatedAt: Date;
  trustBadge?: 'bronze' | 'silver' | 'gold' | 'platinum';
}

class TrustSafetyServiceClass {
  private verificationCache = new Map<string, UserVerification>();
  private reportsCache = new Map<string, SafetyReport[]>();
  private fraudIndicatorsCache = new Map<string, FraudIndicator[]>();
  private trustScoresCache = new Map<string, TrustScore>();

  // VERIFICATION
  async initiateVerification(
    userId: string,
    documentType: string,
    documentNumber: string
  ): Promise<string> {
    try {
      const verification: UserVerification = {
        userId,
        status: 'pending',
        documentType,
        documentNumber,
        verificationScore: 0,
      };

      this.verificationCache.set(userId, verification);

      // Trigger background verification process
      // In production: call legal/verification API, validate with registries
      console.log(`Verification initiated for ${userId} with ${documentType}`);

      return 'verification_initiated';
    } catch (error) {
      console.error('Failed to initiate verification:', error);
      return 'error';
    }
  }

  async getVerificationStatus(userId: string): Promise<UserVerification | null> {
    try {
      if (this.verificationCache.has(userId)) {
        return this.verificationCache.get(userId) || null;
      }

      // Mock verified user
      const verification: UserVerification = {
        userId,
        status: 'verified',
        documentType: 'aadhar',
        documentNumber: '****1234',
        verifiedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
        expiresAt: new Date(Date.now() + 335 * 24 * 60 * 60 * 1000),
        verificationScore: 95,
      };

      this.verificationCache.set(userId, verification);
      return verification;
    } catch (error) {
      console.error('Failed to get verification status:', error);
      return null;
    }
  }

  async completeVerification(userId: string, isApproved: boolean, score: number = 0): Promise<boolean> {
    try {
      const verification = this.verificationCache.get(userId);
      if (!verification) return false;

      verification.status = isApproved ? 'verified' : 'rejected';
      verification.verificationScore = score;
      verification.verifiedAt = new Date();

      return true;
    } catch (error) {
      console.error('Failed to complete verification:', error);
      return false;
    }
  }

  // TRUST SCORE
  async getTrustScore(userId: string): Promise<TrustScore> {
    if (this.trustScoresCache.has(userId)) {
      return this.trustScoresCache.get(userId)!;
    }

    try {
      const verification = await this.getVerificationStatus(userId);
      const verificationScore = verification?.verificationScore || 0;

      // Calculate component scores
      const transactionHistoryScore = 78;
      const reviewHistoryScore = 82;
      const reportHistoryScore = 90;
      const paymentHistoryScore = 95;

      // Calculate overall score
      const score = Math.round(
        (verificationScore * 0.25 +
          transactionHistoryScore * 0.2 +
          reviewHistoryScore * 0.2 +
          reportHistoryScore * 0.2 +
          paymentHistoryScore * 0.15) /
          5
      );

      const trustScore: TrustScore = {
        userId,
        score,
        breakdown: {
          verificationScore,
          transactionHistoryScore,
          reviewHistoryScore,
          reportHistoryScore,
          paymentHistoryScore,
        },
        updatedAt: new Date(),
        trustBadge:
          score >= 90
            ? 'platinum'
            : score >= 75
              ? 'gold'
              : score >= 60
                ? 'silver'
                : score >= 40
                  ? 'bronze'
                  : undefined,
      };

      this.trustScoresCache.set(userId, trustScore);
      return trustScore;
    } catch (error) {
      console.error('Failed to get trust score:', error);
      return {
        userId,
        score: 0,
        breakdown: {
          verificationScore: 0,
          transactionHistoryScore: 0,
          reviewHistoryScore: 0,
          reportHistoryScore: 0,
          paymentHistoryScore: 0,
        },
        updatedAt: new Date(),
      };
    }
  }

  // SAFETY REPORTS
  async reportUser(
    reporterId: string,
    reportedUserId: string,
    type: SafetyReport['type'],
    description: string,
    evidence?: string[]
  ): Promise<string> {
    try {
      const report: SafetyReport = {
        id: `report_${Date.now()}`,
        reporterId,
        reportedUserId,
        type,
        description,
        evidence,
        createdAt: new Date(),
        status: 'reported',
      };

      const userReports = this.reportsCache.get(reportedUserId) || [];
      userReports.push(report);
      this.reportsCache.set(reportedUserId, userReports);

      // Trigger safety review process
      await this.checkFraudIndicators(reportedUserId, type);

      return report.id;
    } catch (error) {
      console.error('Failed to report user:', error);
      return '';
    }
  }

  async getUserReports(userId: string): Promise<SafetyReport[]> {
    try {
      return this.reportsCache.get(userId) || [];
    } catch (error) {
      console.error('Failed to get user reports:', error);
      return [];
    }
  }

  async resolveReport(reportId: string, resolution: string): Promise<boolean> {
    try {
      // Find and update report
      for (const [, reports] of this.reportsCache) {
        const report = reports.find((r) => r.id === reportId);
        if (report) {
          report.status = 'resolved';
          report.resolution = resolution;
          return true;
        }
      }
      return false;
    } catch (error) {
      console.error('Failed to resolve report:', error);
      return false;
    }
  }

  // FRAUD DETECTION
  private async checkFraudIndicators(userId: string, reportType: string): Promise<void> {
    try {
      const indicators = this.fraudIndicatorsCache.get(userId) || [];

      // Analyze patterns
      if (reportType === 'fraud') {
        const fraudIndicator: FraudIndicator = {
          userId,
          type: 'multiple_disputes',
          severity: indicators.length > 2 ? 'high' : 'low',
          detectedAt: new Date(),
          details: { reportType },
        };

        indicators.push(fraudIndicator);
        this.fraudIndicatorsCache.set(userId, indicators);
      }
    } catch (error) {
      console.error('Failed to check fraud indicators:', error);
    }
  }

  async getFraudIndicators(userId: string): Promise<FraudIndicator[]> {
    try {
      return this.fraudIndicatorsCache.get(userId) || [];
    } catch (error) {
      console.error('Failed to get fraud indicators:', error);
      return [];
    }
  }

  // SAFETY ACTIONS
  async suspendUser(userId: string, reason: string, duration: number): Promise<boolean> {
    try {
      console.log(`User ${userId} suspended for ${duration}ms. Reason: ${reason}`);
      // Update in database
      return true;
    } catch (error) {
      console.error('Failed to suspend user:', error);
      return false;
    }
  }

  async blacklistUser(userId: string, reason: string, permanent: boolean = false): Promise<boolean> {
    try {
      console.log(`User ${userId} ${permanent ? 'permanently' : 'temporarily'} blacklisted. Reason: ${reason}`);
      // Update in database
      return true;
    } catch (error) {
      console.error('Failed to blacklist user:', error);
      return false;
    }
  }

  async unblockUser(userId: string): Promise<boolean> {
    try {
      console.log(`User ${userId} unblocked`);
      return true;
    } catch (error) {
      console.error('Failed to unblock user:', error);
      return false;
    }
  }

  // VERIFIED BADGE
  async isVerifiedUser(userId: string): Promise<boolean> {
    try {
      const verification = await this.getVerificationStatus(userId);
      return verification?.status === 'verified' || false;
    } catch (error) {
      console.error('Failed to check verification status:', error);
      return false;
    }
  }

  async getVerifiedUsersCount(): Promise<number> {
    try {
      return Array.from(this.verificationCache.values()).filter((v) => v.status === 'verified').length;
    } catch (error) {
      console.error('Failed to get verified users count:', error);
      return 0;
    }
  }

  clearCache(): void {
    this.verificationCache.clear();
    this.reportsCache.clear();
    this.fraudIndicatorsCache.clear();
    this.trustScoresCache.clear();
  }
}

export const trustSafetyService = new TrustSafetyServiceClass();
export { TrustSafetyServiceClass };
