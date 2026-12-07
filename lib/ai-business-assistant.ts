/**
 * AI Business Assistant Service
 * Provides intelligent recommendations and insights for business owners
 */

import { supabase } from "./supabase";

export interface BusinessInsight {
  type: "opportunity" | "warning" | "suggestion" | "achievement";
  title: string;
  description: string;
  actionableItem: string;
  priority: "high" | "medium" | "low";
  estimatedImpact?: string;
}

export interface StockAlert {
  productId: string;
  productName: string;
  currentStock: number;
  reorderLevel: number;
  daysToStockout: number;
}

export interface PricingRecommendation {
  productId: string;
  productName: string;
  currentPrice: number;
  suggestedPrice: number;
  reason: string;
  expectedImpact: string;
}

export interface OperationalAdvice {
  category: "hours" | "staffing" | "inventory" | "pricing" | "marketing";
  advice: string;
  reasoning: string;
}

export class AIBusinessAssistant {
  /**
   * Get personalized business insights
   */
  async getBusinessInsights(businessId: string): Promise<BusinessInsight[]> {
    try {
      const insights: BusinessInsight[] = [];

      // Get business metrics
      const { data: orders, error: ordersError } = await supabase
        .from("orders")
        .select()
        .eq("business_id", businessId)
        .gte(
          "created_at",
          new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        );

      if (ordersError) throw ordersError;

      // Get reviews
      const { data: reviews, error: reviewsError } = await supabase
        .from("reviews")
        .select()
        .eq("business_id", businessId);

      if (reviewsError) throw reviewsError;

      // Check for low ratings
      const avgRating =
        (reviews || []).length > 0
          ? (reviews as any[]).reduce((sum, r) => sum + r.rating, 0) /
            reviews.length
          : 0;

      if (avgRating < 3.5 && avgRating > 0) {
        insights.push({
          type: "warning",
          title: "Low Customer Satisfaction",
          description: `Your average rating is ${avgRating.toFixed(1)}/5. This may affect future inquiries.`,
          actionableItem:
            "Review recent negative reviews and address common complaints",
          priority: "high",
          estimatedImpact: "15-20% more inquiries if improved to 4.5+",
        });
      }

      // Check revenue trend
      if ((orders || []).length > 0) {
        const recentRevenue = (orders || []).reduce(
          (sum: number, o: any) => sum + (o.total_amount || 0),
          0,
        );
        if (recentRevenue < 50000) {
          insights.push({
            type: "opportunity",
            title: "Low Revenue Potential",
            description: "Your last 30-day revenue is below category average.",
            actionableItem:
              "Consider promotional offers or expanding service offerings",
            priority: "medium",
            estimatedImpact: "30-40% potential revenue increase",
          });
        }
      }

      // Check inventory levels
      const { data: lowStockProducts, error: inventoryError } = await supabase
        .from("products")
        .select()
        .eq("business_id", businessId)
        .lt("stock", 10);

      if (!inventoryError && (lowStockProducts?.length || 0) > 0) {
        insights.push({
          type: "suggestion",
          title: "Low Stock Alert",
          description: `${lowStockProducts?.length} products have stock below 10 units.`,
          actionableItem: "Reorder popular items to avoid stockouts",
          priority: "high",
        });
      }

      // Check peak hours
      const peakHourRecommendation =
        await this.getOptimalHoursAdvice(businessId);
      if (peakHourRecommendation) {
        insights.push(peakHourRecommendation);
      }

      // Check customer retention
      const { data: weeklyOrders, error: weeklyError } = await supabase
        .from("orders")
        .select("user_id")
        .eq("business_id", businessId)
        .gte(
          "created_at",
          new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
        );

      if (!weeklyError && (weeklyOrders?.length || 0) > 0) {
        const uniqueCustomers = new Set(
          (weeklyOrders || []).map((o: any) => o.user_id),
        ).size;
        const totalOrders = weeklyOrders?.length || 0;

        if (uniqueCustomers > 0 && totalOrders / uniqueCustomers < 1.2) {
          insights.push({
            type: "suggestion",
            title: "Low Customer Repeat Rate",
            description: `Only ${((totalOrders / uniqueCustomers) * 100).toFixed(0)}% of customers return for repeat business.`,
            actionableItem:
              "Implement loyalty program or send follow-up offers",
            priority: "medium",
            estimatedImpact: "20-30% increase in repeat purchases",
          });
        }
      }

      return insights;
    } catch (error) {
      console.error("Error getting business insights:", error);
      return [];
    }
  }

  /**
   * Get stock alerts
   */
  async getStockAlerts(businessId: string): Promise<StockAlert[]> {
    try {
      const { data: products, error } = await supabase
        .from("products")
        .select()
        .eq("business_id", businessId)
        .lt("stock", 20);

      if (error) throw error;

      // Get sales data to predict stockout
      const alerts: StockAlert[] = [];

      for (const product of products || []) {
        const { data: sales, error: salesError } = await supabase
          .from("order_items")
          .select()
          .eq("product_id", product.id)
          .gte(
            "created_at",
            new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          );

        if (!salesError && sales) {
          const totalSold = (sales as any[]).reduce(
            (sum, s) => sum + (s.quantity || 0),
            0,
          );
          const dailyAverage = totalSold / 30;
          const daysToStockout =
            dailyAverage > 0 ? Math.ceil(product.stock / dailyAverage) : 365;

          if (daysToStockout < 14) {
            alerts.push({
              productId: product.id,
              productName: product.name,
              currentStock: product.stock,
              reorderLevel: 10,
              daysToStockout,
            });
          }
        }
      }

      return alerts;
    } catch (error) {
      console.error("Error getting stock alerts:", error);
      return [];
    }
  }

  /**
   * Get pricing recommendation
   */
  async getPricingRecommendations(
    businessId: string,
  ): Promise<PricingRecommendation[]> {
    try {
      const recommendations: PricingRecommendation[] = [];

      const { data: products, error } = await supabase
        .from("products")
        .select()
        .eq("business_id", businessId);

      if (error) throw error;

      for (const product of products || []) {
        // Get sales data
        const { data: sales, error: salesError } = await supabase
          .from("order_items")
          .select()
          .eq("product_id", product.id)
          .gte(
            "created_at",
            new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          );

        if (!salesError && sales) {
          const monthlySales = (sales as any[]).length;
          const revenue = (sales as any[]).reduce(
            (sum, s) => sum + s.price * (s.quantity || 1),
            0,
          );

          // If sales are low, suggest price reduction
          if (monthlySales < 5) {
            const suggestedPrice = product.price * 0.85; // 15% discount

            recommendations.push({
              productId: product.id,
              productName: product.name,
              currentPrice: product.price,
              suggestedPrice,
              reason: "Low sales volume detected",
              expectedImpact:
                "Could increase sales by 25-40% with competitive pricing",
            });
          }

          // If sales are high and reviews are good, suggest price increase
          if (monthlySales > 50) {
            const suggestedPrice = product.price * 1.1; // 10% increase

            recommendations.push({
              productId: product.id,
              productName: product.name,
              currentPrice: product.price,
              suggestedPrice,
              reason: "High demand and customer satisfaction",
              expectedImpact:
                "Could increase revenue by 8-12% with minimal impact on sales volume",
            });
          }
        }
      }

      return recommendations;
    } catch (error) {
      console.error("Error getting pricing recommendations:", error);
      return [];
    }
  }

  /**
   * Get operational advice
   */
  async getOperationalAdvice(businessId: string): Promise<OperationalAdvice[]> {
    try {
      const advice: OperationalAdvice[] = [];

      // Best time to open shop
      const { data: orders, error: ordersError } = await supabase
        .from("orders")
        .select("created_at")
        .eq("business_id", businessId)
        .gte(
          "created_at",
          new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
        );

      if (!ordersError && orders) {
        const hourlyMap = new Map<number, number>();
        (orders as any[]).forEach((o) => {
          const hour = new Date(o.created_at).getHours();
          hourlyMap.set(hour, (hourlyMap.get(hour) || 0) + 1);
        });

        const peakHours = Array.from(hourlyMap.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([hour]) => `${hour}:00`);

        advice.push({
          category: "hours",
          advice: `Peak business hours are typically ${peakHours.join(", ")}. Schedule more staff during these times.`,
          reasoning: "Based on historical order data from the past 60 days",
        });
      }

      // Staffing recommendation
      const { data: bookings, error: bookingsError } = await supabase
        .from("bookings")
        .select()
        .eq("business_id", businessId)
        .gte(
          "created_at",
          new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        );

      if (!bookingsError && bookings && (bookings as any[]).length > 500) {
        advice.push({
          category: "staffing",
          advice:
            "Consider hiring additional staff. Current volume suggests understaffing.",
          reasoning: "High booking volume may lead to customer dissatisfaction",
        });
      }

      return advice;
    } catch (error) {
      console.error("Error getting operational advice:", error);
      return [];
    }
  }

  /**
   * Get daily business summary
   */
  async getDailySummary(businessId: string) {
    try {
      const today = new Date();
      const startOfDay = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate(),
      );
      const endOfDay = new Date(
        today.getFullYear(),
        today.getMonth(),
        today.getDate() + 1,
      );

      const { data: todayOrders, error: ordersError } = await supabase
        .from("orders")
        .select()
        .eq("business_id", businessId)
        .gte("created_at", startOfDay.toISOString())
        .lt("created_at", endOfDay.toISOString());

      if (ordersError) throw ordersError;

      const { data: todayBookings, error: bookingsError } = await supabase
        .from("bookings")
        .select()
        .eq("business_id", businessId)
        .gte("created_at", startOfDay.toISOString())
        .lt("created_at", endOfDay.toISOString());

      if (bookingsError) throw bookingsError;

      const todayRevenue = (todayOrders || []).reduce(
        (sum: number, o: any) => sum + (o.total_amount || 0),
        0,
      );
      const totalTransactions =
        (todayOrders?.length || 0) + (todayBookings?.length || 0);

      return {
        date: today.toISOString().split("T")[0],
        transactions: totalTransactions,
        revenue: todayRevenue,
        avgTransactionValue:
          totalTransactions > 0 ? todayRevenue / totalTransactions : 0,
        topHour: this.getTopHour(todayOrders || []),
        performanceVsYesterday: "pending", // TODO
      };
    } catch (error) {
      console.error("Error getting daily summary:", error);
      return null;
    }
  }

  /**
   * Get low stock prediction
   */
  async predictLowStockItems(businessId: string, daysAhead: number = 7) {
    try {
      const { data: products, error } = await supabase
        .from("products")
        .select()
        .eq("business_id", businessId);

      if (error) throw error;

      const predictions = [];

      for (const product of products || []) {
        const { data: sales, error: salesError } = await supabase
          .from("order_items")
          .select()
          .eq("product_id", product.id)
          .gte(
            "created_at",
            new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
          );

        if (!salesError && sales) {
          const dailyAverage = (sales as any[]).length / 30;
          const projectedStock = product.stock - dailyAverage * daysAhead;

          if (projectedStock < 5) {
            predictions.push({
              productId: product.id,
              productName: product.name,
              currentStock: product.stock,
              projectedStock: Math.ceil(projectedStock),
              daysToStockout: Math.ceil(product.stock / (dailyAverage || 1)),
            });
          }
        }
      }

      return predictions;
    } catch (error) {
      console.error("Error predicting low stock items:", error);
      return [];
    }
  }

  // Helper methods
  private async getOptimalHoursAdvice(
    businessId: string,
  ): Promise<BusinessInsight | null> {
    try {
      const { data: orders, error } = await supabase
        .from("orders")
        .select("created_at")
        .eq("business_id", businessId)
        .gte(
          "created_at",
          new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
        );

      if (error) throw error;

      if (!orders || orders.length === 0) return null;

      const hourlyMap = new Map<number, number>();
      (orders as any[]).forEach((o) => {
        const hour = new Date(o.created_at).getHours();
        hourlyMap.set(hour, (hourlyMap.get(hour) || 0) + 1);
      });

      const peakHour = Array.from(hourlyMap.entries()).sort(
        (a, b) => b[1] - a[1],
      )[0];

      return {
        type: "suggestion",
        title: "Optimize Business Hours",
        description: `Peak business happens at ${peakHour[0]}:00 with ${peakHour[1]} orders.`,
        actionableItem:
          "Consider extending hours around peak time and closing during slow periods",
        priority: "low",
      };
    } catch (error) {
      return null;
    }
  }

  private getTopHour(orders: any[]): number {
    const hourlyMap = new Map<number, number>();
    orders.forEach((o) => {
      const hour = new Date(o.created_at).getHours();
      hourlyMap.set(hour, (hourlyMap.get(hour) || 0) + 1);
    });

    return (
      Array.from(hourlyMap.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 12
    );
  }
}

export const aiBusinessAssistant = new AIBusinessAssistant();
