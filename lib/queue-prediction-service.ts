/**
 * Queue Prediction & Wait Time Estimation Service
 * Provides real-time queue predictions and wait time estimates
 */

import { supabase } from "./supabase";

export interface QueueMetrics {
  businessId: string;
  currentQueueLength: number;
  estimatedWaitMinutes: number;
  peakHours: number[];
  avgServiceTimeMinutes: number;
  staffCount: number;
  occupancyRate: number;
  isBusy: boolean;
  timestamp?: number;
}

export interface WaitTimeData {
  businessId: string;
  timestamp: string;
  waitTimeMinutes: number;
  queueLength: number;
  serviceTime: number;
  staffAvailable: number;
}

export class QueuePredictionService {
  private queueCache: Map<string, QueueMetrics> = new Map();
  private waitTimeHistory: Map<string, WaitTimeData[]> = new Map();

  /**
   * Get current wait time for a business
   */
  async getEstimatedWaitTime(businessId: string): Promise<number> {
    try {
      const metrics = await this.getQueueMetrics(businessId);
      return metrics?.estimatedWaitMinutes || 0;
    } catch (error) {
      console.error("Error getting estimated wait time:", error);
      return 0;
    }
  }

  /**
   * Get comprehensive queue metrics
   */
  async getQueueMetrics(businessId: string): Promise<QueueMetrics | null> {
    try {
      // Check cache first (5-minute cache)
      const cached = this.queueCache.get(businessId);
      if (
        cached &&
        Date.now() - parseInt(cached.timestamp as any) < 5 * 60 * 1000
      ) {
        return cached;
      }

      // Get current queue length
      const { data: bookings, error: bookingsError } = await supabase
        .from("bookings")
        .select()
        .eq("business_id", businessId)
        .in("status", ["pending", "confirmed"])
        .order("created_at", { ascending: true });

      if (bookingsError) throw bookingsError;

      // Get business info including staff
      const { data: business, error: businessError } = await supabase
        .from("businesses")
        .select()
        .eq("id", businessId)
        .single();

      if (businessError) throw businessError;

      // Get average service time
      const { data: completedBookings, error: completedError } = await supabase
        .from("bookings")
        .select()
        .eq("business_id", businessId)
        .eq("status", "completed")
        .gte(
          "created_at",
          new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        );

      if (completedError) throw completedError;

      const avgServiceTime = this.calculateAverageServiceTime(
        completedBookings || [],
      );
      const queueLength = bookings?.length || 0;
      const staffCount = business?.staff_count || 1;
      const estimatedWaitMinutes = this.calculateWaitTime(
        queueLength,
        avgServiceTime,
        staffCount,
      );

      const maxCapacity = staffCount * 5; // Each staff can handle ~5 simultaneous + queue
      const occupancyRate = (queueLength / maxCapacity) * 100;

      const metrics: QueueMetrics = {
        businessId,
        currentQueueLength: queueLength,
        estimatedWaitMinutes,
        peakHours: await this.getPeakHours(businessId),
        avgServiceTimeMinutes: avgServiceTime,
        staffCount,
        occupancyRate: Math.min(occupancyRate, 100),
        isBusy: estimatedWaitMinutes > 30,
      };

      // Cache the metrics
      this.queueCache.set(businessId, {
        ...metrics,
        timestamp: Date.now() as any,
      });

      return metrics;
    } catch (error) {
      console.error("Error getting queue metrics:", error);
      return null;
    }
  }

  /**
   * Record wait time data for analytics
   */
  async recordWaitTime(
    businessId: string,
    waitTimeMinutes: number,
    queueLength: number,
    serviceTime: number,
    staffAvailable: number,
  ): Promise<void> {
    try {
      const data: WaitTimeData = {
        businessId,
        timestamp: new Date().toISOString(),
        waitTimeMinutes,
        queueLength,
        serviceTime,
        staffAvailable,
      };

      // Store in database for analytics
      await supabase.from("queue_wait_times").insert(data);

      // Update history cache
      if (!this.waitTimeHistory.has(businessId)) {
        this.waitTimeHistory.set(businessId, []);
      }
      this.waitTimeHistory.get(businessId)!.push(data);

      // Keep only last 100 records
      const history = this.waitTimeHistory.get(businessId)!;
      if (history.length > 100) {
        history.shift();
      }
    } catch (error) {
      console.error("Error recording wait time:", error);
    }
  }

  /**
   * Predict when queue will empty
   */
  async predictQueueEmptyTime(businessId: string): Promise<Date | null> {
    try {
      const metrics = await this.getQueueMetrics(businessId);
      if (!metrics) return null;

      const serviceTimePerCustomer = metrics.avgServiceTimeMinutes;
      const totalWaitTime =
        (metrics.currentQueueLength / metrics.staffCount) *
        serviceTimePerCustomer;

      const emptyTime = new Date();
      emptyTime.setMinutes(emptyTime.getMinutes() + totalWaitTime);

      return emptyTime;
    } catch (error) {
      console.error("Error predicting queue empty time:", error);
      return null;
    }
  }

  /**
   * Get real-time queue status
   */
  async getQueueStatus(businessId: string): Promise<{
    status: "low" | "medium" | "high" | "critical";
    message: string;
  }> {
    try {
      const metrics = await this.getQueueMetrics(businessId);
      if (!metrics) return { status: "low", message: "Unknown status" };

      const waitTime = metrics.estimatedWaitMinutes;

      if (waitTime <= 10) {
        return {
          status: "low",
          message: `No wait expected. Average wait: ${waitTime} mins.`,
        };
      } else if (waitTime <= 30) {
        return {
          status: "medium",
          message: `Moderate wait. Estimated wait: ${waitTime} mins.`,
        };
      } else if (waitTime <= 60) {
        return {
          status: "high",
          message: `High wait. Estimated wait: ${waitTime} mins.`,
        };
      } else {
        return {
          status: "critical",
          message: `Very busy! Wait time: ${waitTime}+ mins. Consider visiting later.`,
        };
      }
    } catch (error) {
      console.error("Error getting queue status:", error);
      return { status: "low", message: "Unable to determine status" };
    }
  }

  /**
   * Get queue prediction for next N hours
   */
  async predictQueueForNext(businessId: string, hours: number = 4) {
    try {
      const predictions = [];
      const peakHours = await this.getPeakHours(businessId);
      const now = new Date();

      for (let i = 0; i < hours; i++) {
        const futureTime = new Date(now.getTime() + i * 60 * 60 * 1000);
        const hour = futureTime.getHours();
        const isPeakHour = peakHours.includes(hour);

        // Get historical data for this hour
        const { data: historicalData, error } = await supabase
          .from("queue_wait_times")
          .select()
          .eq("business_id", businessId)
          .gte(
            "timestamp",
            new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
          );

        if (error) throw error;

        const hourlyData = (historicalData || []).filter((d: any) => {
          const recordHour = new Date(d.timestamp).getHours();
          return recordHour === hour;
        });

        const avgWait =
          hourlyData.length > 0
            ? hourlyData.reduce(
                (sum: number, d: any) => sum + d.waitTimeMinutes,
                0,
              ) / hourlyData.length
            : 0;

        predictions.push({
          hour: futureTime.toISOString(),
          estimatedWaitMinutes: Math.round(avgWait),
          isPeakHour,
          confidence: hourlyData.length > 0 ? "high" : "low",
        });
      }

      return predictions;
    } catch (error) {
      console.error("Error predicting queue:", error);
      return [];
    }
  }

  /**
   * Notify customer about queue position
   */
  async getQueuePosition(
    userId: string,
    businessId: string,
  ): Promise<number | null> {
    try {
      const { data: bookings, error } = await supabase
        .from("bookings")
        .select()
        .eq("business_id", businessId)
        .in("status", ["pending", "confirmed"])
        .order("created_at", { ascending: true });

      if (error) throw error;

      const userBooking = (bookings || []).find(
        (b: any) => b.user_id === userId,
      );
      if (!userBooking) return null;

      const position =
        (bookings || []).findIndex((b: any) => b.id === userBooking.id) + 1;
      return position;
    } catch (error) {
      console.error("Error getting queue position:", error);
      return null;
    }
  }

  /**
   * Get staff requirement suggestion
   */
  async getStaffRequirementSuggestion(businessId: string): Promise<{
    currentStaff: number;
    suggestedStaff: number;
    reason: string;
  } | null> {
    try {
      const metrics = await this.getQueueMetrics(businessId);
      if (!metrics) return null;

      // If occupancy is above 80%, recommend more staff
      const suggestedStaff =
        metrics.occupancyRate > 80
          ? metrics.staffCount + 1
          : metrics.staffCount;

      return {
        currentStaff: metrics.staffCount,
        suggestedStaff,
        reason:
          metrics.occupancyRate > 80
            ? "High occupancy rate. Adding one more staff member can reduce wait times."
            : "Current staffing is adequate.",
      };
    } catch (error) {
      console.error("Error getting staff requirement suggestion:", error);
      return null;
    }
  }

  // Helper methods
  private calculateWaitTime(
    queueLength: number,
    avgServiceTime: number,
    staffCount: number,
  ): number {
    // Formula: (Queue Length / Staff) * Average Service Time
    return Math.ceil((queueLength / Math.max(staffCount, 1)) * avgServiceTime);
  }

  private calculateAverageServiceTime(completedBookings: any[]): number {
    if (completedBookings.length === 0) return 20; // Default 20 minutes

    const totalTime = completedBookings.reduce((sum, booking: any) => {
      if (booking.started_at && booking.completed_at) {
        const duration =
          (new Date(booking.completed_at).getTime() -
            new Date(booking.started_at).getTime()) /
          (60 * 1000);
        return sum + duration;
      }
      return sum;
    }, 0);

    return Math.ceil(totalTime / completedBookings.length);
  }

  private async getPeakHours(businessId: string): Promise<number[]> {
    try {
      const { data, error } = await supabase
        .from("bookings")
        .select()
        .eq("business_id", businessId)
        .eq("status", "completed")
        .gte(
          "created_at",
          new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        );

      if (error) throw error;

      const hourlyCount = new Map<number, number>();
      (data || []).forEach((booking: any) => {
        const hour = new Date(booking.created_at).getHours();
        hourlyCount.set(hour, (hourlyCount.get(hour) || 0) + 1);
      });

      const avgPerHour = (data?.length || 0) / 24;
      return Array.from(hourlyCount.entries())
        .filter(([_, count]) => count > avgPerHour)
        .map(([hour]) => hour)
        .sort();
    } catch (error) {
      console.error("Error getting peak hours:", error);
      return [12, 13, 18, 19]; // Default lunch and dinner hours
    }
  }

  clearCache() {
    this.queueCache.clear();
    this.waitTimeHistory.clear();
  }
}

export const queuePredictionService = new QueuePredictionService();
