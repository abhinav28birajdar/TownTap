/**
 * Business Analytics & Insights Service
 * Provides comprehensive analytics for business owners
 */

import { supabase } from "./supabase";

export interface BusinessMetrics {
  totalOrders: number;
  totalRevenue: number;
  avgOrderValue: number;
  totalCustomers: number;
  repeatingCustomers: number;
  averageRating: number;
  totalReviews: number;
  peakHours: { hour: number; orderCount: number }[];
  topProducts: Array<{
    id: string;
    name: string;
    sales: number;
    revenue: number;
  }>;
  topServices: Array<{
    id: string;
    name: string;
    bookings: number;
    revenue: number;
  }>;
  conversionRate: number;
  customerRetentionRate: number;
}

export interface DailyReport {
  date: string;
  orders: number;
  revenue: number;
  customers: number;
  avgOrderValue: number;
  topCategory: string;
  trending: boolean;
}

export interface CustomerInsight {
  customerId: string;
  customerName: string;
  totalSpent: number;
  avgOrderValue: number;
  lastOrderDate: string;
  orderFrequency: number;
  preferredCategories: string[];
  likelyToChurn: boolean;
  lifetimeValue: number;
}

export class BusinessAnalyticsService {
  /**
   * Get comprehensive business metrics
   */
  async getBusinessMetrics(
    businessId: string,
    days: number = 30,
  ): Promise<BusinessMetrics | null> {
    try {
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      // Get orders
      const { data: orders, error: ordersError } = await supabase
        .from("orders")
        .select()
        .eq("business_id", businessId)
        .gte("created_at", startDate.toISOString());

      if (ordersError) throw ordersError;

      // Get bookings
      const { data: bookings, error: bookingsError } = await supabase
        .from("bookings")
        .select()
        .eq("business_id", businessId)
        .gte("created_at", startDate.toISOString());

      if (bookingsError) throw bookingsError;

      // Get reviews
      const { data: reviews, error: reviewsError } = await supabase
        .from("reviews")
        .select()
        .eq("business_id", businessId);

      if (reviewsError) throw reviewsError;

      // Calculate metrics
      const totalOrders = (orders?.length || 0) + (bookings?.length || 0);
      const totalRevenue = (orders || []).reduce(
        (sum, o: any) => sum + (o.total_amount || 0),
        0,
      );
      const avgOrderValue = totalOrders > 0 ? totalRevenue / totalOrders : 0;

      const uniqueCustomers = new Set(
        [...(orders || []), ...(bookings || [])].map((o: any) => o.user_id),
      );

      const peakHours = this.calculatePeakHours([
        ...(orders || []),
        ...(bookings || []),
      ]);
      const topProducts = await this.getTopProducts(businessId, days);
      const topServices = await this.getTopServices(businessId, days);

      const avgRating =
        reviews && reviews.length > 0
          ? (reviews as any[]).reduce((sum, r) => sum + r.rating, 0) /
            reviews.length
          : 0;

      return {
        totalOrders,
        totalRevenue,
        avgOrderValue,
        totalCustomers: uniqueCustomers.size,
        repeatingCustomers: await this.getRepeatingCustomersCount(businessId),
        averageRating: avgRating,
        totalReviews: reviews?.length || 0,
        peakHours,
        topProducts,
        topServices,
        conversionRate: 0, // TODO: Calculate from impressions
        customerRetentionRate: 0, // TODO: Calculate from repeat visits
      };
    } catch (error) {
      console.error("Error getting business metrics:", error);
      return null;
    }
  }

  /**
   * Get daily reports
   */
  async getDailyReports(
    businessId: string,
    days: number = 30,
  ): Promise<DailyReport[]> {
    try {
      const reports: DailyReport[] = [];
      const now = new Date();

      for (let i = days; i >= 0; i--) {
        const currentDate = new Date(now);
        currentDate.setDate(currentDate.getDate() - i);
        const dateStr = currentDate.toISOString().split("T")[0];

        // Get orders for this day
        const { data: dayOrders, error: ordersError } = await supabase
          .from("orders")
          .select()
          .eq("business_id", businessId)
          .gte("created_at", `${dateStr}T00:00:00`)
          .lt("created_at", `${dateStr}T23:59:59`);

        if (ordersError) throw ordersError;

        const revenue = (dayOrders || []).reduce(
          (sum: number, o: any) => sum + (o.total_amount || 0),
          0,
        );
        const orderCount = dayOrders?.length || 0;

        reports.push({
          date: dateStr,
          orders: orderCount,
          revenue,
          customers: new Set((dayOrders || []).map((o: any) => o.user_id)).size,
          avgOrderValue: orderCount > 0 ? revenue / orderCount : 0,
          topCategory: "general", // TODO: Calculate
          trending: revenue > 5000, // Threshold
        });
      }

      return reports;
    } catch (error) {
      console.error("Error getting daily reports:", error);
      return [];
    }
  }

  /**
   * Get customer insights
   */
  async getCustomerInsights(
    businessId: string,
    limit: number = 20,
  ): Promise<CustomerInsight[]> {
    try {
      const { data: orders, error } = await supabase
        .from("orders")
        .select("*, profiles(id, name)")
        .eq("business_id", businessId)
        .order("created_at", { ascending: false });

      if (error) throw error;

      const customerMap = new Map<string, any>();

      (orders || []).forEach((order: any) => {
        if (!customerMap.has(order.user_id)) {
          customerMap.set(order.user_id, {
            customerId: order.user_id,
            customerName: order.profiles?.name || "Unknown",
            totalSpent: 0,
            orders: [],
            lastOrderDate: null,
          });
        }

        const customer = customerMap.get(order.user_id);
        customer.totalSpent += order.total_amount || 0;
        customer.orders.push(order);
        customer.lastOrderDate = order.created_at;
      });

      const insights: CustomerInsight[] = Array.from(customerMap.values())
        .map((customer) => ({
          customerId: customer.customerId,
          customerName: customer.customerName,
          totalSpent: customer.totalSpent,
          avgOrderValue:
            customer.orders.length > 0
              ? customer.totalSpent / customer.orders.length
              : 0,
          lastOrderDate: customer.lastOrderDate,
          orderFrequency: customer.orders.length,
          preferredCategories: [], // TODO: Calculate
          likelyToChurn: this.isLikelyToChurn(customer.lastOrderDate),
          lifetimeValue: customer.totalSpent,
        }))
        .sort((a, b) => b.lifetimeValue - a.lifetimeValue)
        .slice(0, limit);

      return insights;
    } catch (error) {
      console.error("Error getting customer insights:", error);
      return [];
    }
  }

  /**
   * Get revenue comparison
   */
  async getRevenueComparison(businessId: string): Promise<{
    thisMonth: number;
    lastMonth: number;
    growth: number;
  }> {
    try {
      const now = new Date();
      const currentMonth = new Date(now.getFullYear(), now.getMonth(), 1);
      const lastMonth = new Date(now.getFullYear(), now.getMonth() - 1, 1);
      const nextMonth = new Date(now.getFullYear(), now.getMonth() + 1, 1);

      // Get this month's revenue
      const { data: thisMonthOrders, error: thisError } = await supabase
        .from("orders")
        .select()
        .eq("business_id", businessId)
        .gte("created_at", currentMonth.toISOString())
        .lt("created_at", nextMonth.toISOString());

      if (thisError) throw thisError;

      const thisMonthRevenue = (thisMonthOrders || []).reduce(
        (sum: number, o: any) => sum + (o.total_amount || 0),
        0,
      );

      // Get last month's revenue
      const { data: lastMonthOrders, error: lastError } = await supabase
        .from("orders")
        .select()
        .eq("business_id", businessId)
        .gte("created_at", lastMonth.toISOString())
        .lt("created_at", currentMonth.toISOString());

      if (lastError) throw lastError;

      const lastMonthRevenue = (lastMonthOrders || []).reduce(
        (sum: number, o: any) => sum + (o.total_amount || 0),
        0,
      );

      const growth =
        lastMonthRevenue > 0
          ? ((thisMonthRevenue - lastMonthRevenue) / lastMonthRevenue) * 100
          : 0;

      return {
        thisMonth: thisMonthRevenue,
        lastMonth: lastMonthRevenue,
        growth,
      };
    } catch (error) {
      console.error("Error getting revenue comparison:", error);
      return { thisMonth: 0, lastMonth: 0, growth: 0 };
    }
  }

  /**
   * Get performance alerts
   */
  async getPerformanceAlerts(businessId: string): Promise<string[]> {
    try {
      const alerts: string[] = [];

      // Check rating
      const { data: reviews, error: reviewsError } = await supabase
        .from("reviews")
        .select()
        .eq("business_id", businessId);

      if (!reviewsError && reviews) {
        const avgRating =
          (reviews as any[]).reduce((sum, r) => sum + r.rating, 0) /
          reviews.length;
        if (avgRating < 3.5) {
          alerts.push(
            "📉 Your rating is below average. Consider improving service quality.",
          );
        }
      }

      // Check order fulfillment
      const { data: pendingOrders, error: pendingError } = await supabase
        .from("orders")
        .select()
        .eq("business_id", businessId)
        .eq("status", "pending")
        .lt(
          "created_at",
          new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString(),
        );

      if (!pendingError && (pendingOrders?.length || 0) > 0) {
        alerts.push(
          `⏰ You have ${pendingOrders?.length} pending orders older than 24 hours.`,
        );
      }

      // Check inventory
      const { data: lowStockProducts, error: inventoryError } = await supabase
        .from("products")
        .select()
        .eq("business_id", businessId)
        .lt("stock", 5);

      if (!inventoryError && (lowStockProducts?.length || 0) > 0) {
        alerts.push(
          `📦 You have ${lowStockProducts?.length} products with low stock.`,
        );
      }

      return alerts;
    } catch (error) {
      console.error("Error getting performance alerts:", error);
      return [];
    }
  }

  // Helper methods
  private calculatePeakHours(
    data: any[],
  ): { hour: number; orderCount: number }[] {
    const hourlyMap = new Map<number, number>();

    data.forEach((item) => {
      const hour = new Date(item.created_at).getHours();
      hourlyMap.set(hour, (hourlyMap.get(hour) || 0) + 1);
    });

    return Array.from(hourlyMap.entries())
      .map(([hour, count]) => ({ hour, orderCount: count }))
      .sort((a, b) => b.orderCount - a.orderCount)
      .slice(0, 5);
  }

  private async getTopProducts(
    businessId: string,
    days: number,
  ): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from("order_items")
        .select("product_id, quantity, price")
        .eq("business_id", businessId)
        .gte(
          "created_at",
          new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString(),
        );

      if (error) throw error;

      const productMap = new Map<string, any>();
      (data || []).forEach((item: any) => {
        if (!productMap.has(item.product_id)) {
          productMap.set(item.product_id, { sales: 0, revenue: 0 });
        }
        const product = productMap.get(item.product_id);
        product.sales += item.quantity || 0;
        product.revenue += item.price * (item.quantity || 0) || 0;
      });

      return Array.from(productMap.entries())
        .map(([id, data]: [string, any]) => ({ id, ...data }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);
    } catch (error) {
      console.error("Error getting top products:", error);
      return [];
    }
  }

  private async getTopServices(
    businessId: string,
    days: number,
  ): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from("bookings")
        .select("service_id, total_amount")
        .eq("business_id", businessId)
        .gte(
          "created_at",
          new Date(Date.now() - days * 24 * 60 * 60 * 1000).toISOString(),
        );

      if (error) throw error;

      const serviceMap = new Map<string, any>();
      (data || []).forEach((booking: any) => {
        if (!serviceMap.has(booking.service_id)) {
          serviceMap.set(booking.service_id, { bookings: 0, revenue: 0 });
        }
        const service = serviceMap.get(booking.service_id);
        service.bookings += 1;
        service.revenue += booking.total_amount || 0;
      });

      return Array.from(serviceMap.entries())
        .map(([id, data]: [string, any]) => ({ id, ...data }))
        .sort((a, b) => b.revenue - a.revenue)
        .slice(0, 5);
    } catch (error) {
      console.error("Error getting top services:", error);
      return [];
    }
  }

  private async getRepeatingCustomersCount(
    businessId: string,
  ): Promise<number> {
    try {
      const { data, error } = await supabase
        .from("orders")
        .select("user_id")
        .eq("business_id", businessId);

      if (error) throw error;

      const customerFreq = new Map<string, number>();
      (data || []).forEach((order: any) => {
        customerFreq.set(
          order.user_id,
          (customerFreq.get(order.user_id) || 0) + 1,
        );
      });

      return Array.from(customerFreq.values()).filter((count) => count > 1)
        .length;
    } catch (error) {
      console.error("Error getting repeating customers count:", error);
      return 0;
    }
  }

  private isLikelyToChurn(lastOrderDate: string): boolean {
    if (!lastOrderDate) return true;
    const daysSinceOrder = Math.floor(
      (Date.now() - new Date(lastOrderDate).getTime()) / (24 * 60 * 60 * 1000),
    );
    return daysSinceOrder > 60;
  }
}

export const businessAnalyticsService = new BusinessAnalyticsService();
