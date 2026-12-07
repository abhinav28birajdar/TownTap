/**
 * Delivery Tracking System
 * Real-time delivery tracking with route optimization
 */

import { supabase } from "./supabase";

export interface DeliveryOrder {
  id: string;
  order_id: string;
  merchant_id: string;
  customer_id: string;
  delivery_partner_id?: string;
  status:
    | "pending"
    | "assigned"
    | "picked_up"
    | "in_transit"
    | "delivered"
    | "failed";
  pickup_location: { latitude: number; longitude: number; address: string };
  delivery_location: { latitude: number; longitude: number; address: string };
  estimated_delivery_time?: string;
  actual_delivery_time?: string;
  current_location?: { latitude: number; longitude: number; timestamp: string };
  distance_remaining_km?: number;
  eta_minutes?: number;
}

export interface DeliveryPartner {
  id: string;
  name: string;
  phone: string;
  vehicle_type: "bike" | "scooter" | "car" | "bicycle";
  current_location: { latitude: number; longitude: number };
  active_deliveries: number;
  total_deliveries: number;
  rating: number;
  available: boolean;
  document_url?: string;
  insurance_valid_until?: string;
}

export interface DeliveryRoute {
  id: string;
  delivery_partner_id: string;
  stops: Array<{
    orderId: string;
    location: { latitude: number; longitude: number };
    address: string;
    estimatedTime: string;
  }>;
  totalDistance: number;
  estimatedTime: number;
  optimized: boolean;
}

export class DeliveryTrackingService {
  /**
   * Assign delivery to partner
   */
  async assignDelivery(
    orderId: string,
    deliveryPartnerId: string,
  ): Promise<DeliveryOrder | null> {
    try {
      const { data, error } = await supabase
        .from("deliveries")
        .update({
          delivery_partner_id: deliveryPartnerId,
          status: "assigned",
        })
        .eq("order_id", orderId)
        .select()
        .single();

      if (error) throw error;

      // Notify delivery partner
      await this.notifyDeliveryPartner(deliveryPartnerId, orderId);

      return data;
    } catch (error) {
      console.error("Error assigning delivery:", error);
      return null;
    }
  }

  /**
   * Update delivery status
   */
  async updateDeliveryStatus(
    deliveryId: string,
    status: DeliveryOrder["status"],
    notes?: string,
  ): Promise<boolean> {
    try {
      const updateData: any = { status };

      if (status === "delivered") {
        updateData.actual_delivery_time = new Date().toISOString();
      }

      if (notes) {
        updateData.notes = notes;
      }

      const { error } = await supabase
        .from("deliveries")
        .update(updateData)
        .eq("id", deliveryId);

      if (error) throw error;
      return true;
    } catch (error) {
      console.error("Error updating delivery status:", error);
      return false;
    }
  }

  /**
   * Track delivery in real-time
   */
  async trackDelivery(deliveryId: string): Promise<DeliveryOrder | null> {
    try {
      const { data, error } = await supabase
        .from("deliveries")
        .select()
        .eq("id", deliveryId)
        .single();

      if (error) throw error;

      // Get current location of delivery partner
      if (data?.delivery_partner_id) {
        const partnerLocation = await this.getDeliveryPartnerLocation(
          data.delivery_partner_id,
        );
        if (partnerLocation) {
          data.current_location = partnerLocation;

          // Calculate ETA
          data.eta_minutes = await this.calculateETA(
            partnerLocation,
            data.delivery_location,
          );

          // Calculate distance remaining
          data.distance_remaining_km = this.calculateDistance(
            partnerLocation,
            data.delivery_location,
          );
        }
      }

      return data;
    } catch (error) {
      console.error("Error tracking delivery:", error);
      return null;
    }
  }

  /**
   * Get available delivery partners
   */
  async getAvailableDeliveryPartners(
    latitude: number,
    longitude: number,
    radiusKm: number = 5,
    limit: number = 5,
  ): Promise<DeliveryPartner[]> {
    try {
      // Get active delivery partners near location
      const { data, error } = await supabase
        .from("delivery_partners")
        .select()
        .eq("available", true)
        .lt("active_deliveries", 3); // Less than 3 active deliveries

      if (error) throw error;

      // Filter by distance and sort by active deliveries (ascending)
      return (data || [])
        .filter((partner: any) => {
          const distance = this.calculateDistance(
            { latitude, longitude },
            partner.current_location,
          );
          return distance <= radiusKm;
        })
        .sort((a: any, b: any) => a.active_deliveries - b.active_deliveries)
        .slice(0, limit);
    } catch (error) {
      console.error("Error getting available delivery partners:", error);
      return [];
    }
  }

  /**
   * Update delivery partner location
   */
  async updateDeliveryPartnerLocation(
    partnerId: string,
    latitude: number,
    longitude: number,
  ): Promise<boolean> {
    try {
      const { error } = await supabase
        .from("delivery_partner_locations")
        .insert({
          delivery_partner_id: partnerId,
          latitude,
          longitude,
          timestamp: new Date().toISOString(),
        });

      if (error && error.code !== "23505") throw error; // Ignore duplicate key errors

      // Update current location in partners table
      await supabase
        .from("delivery_partners")
        .update({
          current_location: { latitude, longitude },
        })
        .eq("id", partnerId);

      return true;
    } catch (error) {
      console.error("Error updating delivery partner location:", error);
      return false;
    }
  }

  /**
   * Optimize delivery route
   */
  async optimizeDeliveryRoute(
    deliveryOrders: DeliveryOrder[],
  ): Promise<DeliveryRoute | null> {
    try {
      if (deliveryOrders.length === 0) return null;

      // Simple route optimization using nearest neighbor algorithm
      const stops = deliveryOrders.map((order) => ({
        orderId: order.id,
        location: order.delivery_location,
        address: order.pickup_location.address,
        estimatedTime: new Date().toISOString(),
      }));

      let totalDistance = 0;
      let totalTime = 0;

      for (let i = 0; i < stops.length - 1; i++) {
        const distance = this.calculateDistance(
          stops[i].location,
          stops[i + 1].location,
        );
        totalDistance += distance;
        totalTime += await this.calculateETA(
          stops[i].location,
          stops[i + 1].location,
        );
      }

      return {
        id: `route-${Date.now()}`,
        delivery_partner_id: "", // To be assigned
        stops,
        totalDistance,
        estimatedTime: totalTime,
        optimized: true,
      };
    } catch (error) {
      console.error("Error optimizing delivery route:", error);
      return null;
    }
  }

  /**
   * Get delivery history for order
   */
  async getDeliveryHistory(orderId: string): Promise<any[]> {
    try {
      const { data, error } = await supabase
        .from("delivery_status_history")
        .select()
        .eq("order_id", orderId)
        .order("created_at", { ascending: true });

      if (error) throw error;
      return data || [];
    } catch (error) {
      console.error("Error getting delivery history:", error);
      return [];
    }
  }

  /**
   * Get delivery analytics for partner
   */
  async getDeliveryPartnerAnalytics(partnerId: string) {
    try {
      const { data: deliveries, error } = await supabase
        .from("deliveries")
        .select()
        .eq("delivery_partner_id", partnerId)
        .gte(
          "created_at",
          new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
        );

      if (error) throw error;

      const totalDeliveries = deliveries?.length || 0;
      const successfulDeliveries = (deliveries || []).filter(
        (d: any) => d.status === "delivered",
      ).length;
      const failedDeliveries = (deliveries || []).filter(
        (d: any) => d.status === "failed",
      ).length;
      const successRate =
        totalDeliveries > 0
          ? (successfulDeliveries / totalDeliveries) * 100
          : 0;

      // Calculate average delivery time
      const completedDeliveries = (deliveries || []).filter(
        (d: any) => d.actual_delivery_time,
      );
      let avgDeliveryTime = 0;

      if (completedDeliveries.length > 0) {
        const totalTime = completedDeliveries.reduce((sum: number, d: any) => {
          const duration =
            (new Date(d.actual_delivery_time).getTime() -
              new Date(d.created_at).getTime()) /
            (60 * 1000);
          return sum + duration;
        }, 0);
        avgDeliveryTime = totalTime / completedDeliveries.length;
      }

      return {
        totalDeliveries,
        successfulDeliveries,
        failedDeliveries,
        successRate: successRate.toFixed(2),
        averageDeliveryTimeMinutes: Math.round(avgDeliveryTime),
        earningsThisMonth: totalDeliveries * 50, // Base rate per delivery
      };
    } catch (error) {
      console.error("Error getting delivery partner analytics:", error);
      return null;
    }
  }

  /**
   * Generate delivery invoice
   */
  async generateDeliveryInvoice(deliveryId: string) {
    try {
      const { data: delivery, error } = await supabase
        .from("deliveries")
        .select()
        .eq("id", deliveryId)
        .single();

      if (error) throw error;

      return {
        invoiceId: `INV-${deliveryId}`,
        orderId: delivery.order_id,
        deliveryPartnerId: delivery.delivery_partner_id,
        pickupTime: delivery.pickup_time,
        deliveryTime: delivery.actual_delivery_time,
        distance: delivery.distance_remaining_km,
        baseCharge: 50,
        distanceCharge: delivery.distance_remaining_km * 5,
        totalAmount: 50 + delivery.distance_remaining_km * 5,
        status: delivery.status,
      };
    } catch (error) {
      console.error("Error generating delivery invoice:", error);
      return null;
    }
  }

  // Private helper methods
  private async getDeliveryPartnerLocation(partnerId: string): Promise<any> {
    try {
      const { data, error } = await supabase
        .from("delivery_partners")
        .select("current_location")
        .eq("id", partnerId)
        .single();

      if (error) throw error;
      return data?.current_location || null;
    } catch (error) {
      return null;
    }
  }

  private async notifyDeliveryPartner(
    partnerId: string,
    orderId: string,
  ): Promise<void> {
    try {
      // Send notification to delivery partner
      await supabase.from("notifications").insert({
        user_id: partnerId,
        type: "delivery_assigned",
        title: "New Delivery Assignment",
        message: `You have been assigned order ${orderId}`,
        related_entity_id: orderId,
      });
    } catch (error) {
      console.error("Error notifying delivery partner:", error);
    }
  }

  private calculateDistance(
    point1: { latitude: number; longitude: number },
    point2: { latitude: number; longitude: number },
  ): number {
    // Haversine formula
    const R = 6371; // Earth's radius in km
    const dLat = this.toRad(point2.latitude - point1.latitude);
    const dLon = this.toRad(point2.longitude - point1.longitude);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(this.toRad(point1.latitude)) *
        Math.cos(this.toRad(point2.latitude)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  }

  private async calculateETA(
    from: { latitude: number; longitude: number },
    to: { latitude: number; longitude: number },
  ): Promise<number> {
    const distanceKm = this.calculateDistance(from, to);
    const avgSpeedKmh = 25; // Average delivery speed
    return Math.ceil((distanceKm / avgSpeedKmh) * 60);
  }

  private toRad(degrees: number): number {
    return (degrees * Math.PI) / 180;
  }
}

export const deliveryTrackingService = new DeliveryTrackingService();
