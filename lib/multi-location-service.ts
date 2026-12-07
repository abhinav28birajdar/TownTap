/**
 * MULTI-LOCATION & CHAIN MANAGEMENT SERVICE
 * For business chains with multiple locations
 */

export interface LocationDetails {
  id: string;
  businessId: string;
  name: string; // "Pizza Palace - Downtown"
  address: string;
  city: string;
  state: string;
  pincode: string;
  latitude: number;
  longitude: number;
  phoneNumber: string;
  email: string;
  openingDate: Date;
}

export interface LocationMetrics {
  locationId: string;
  revenue: number;
  orderCount: number;
  averageOrderValue: number;
  customerCount: number;
  averageRating: number;
  peakHours: string[];
  performanceVsChain: number; // percentage above/below chain average
}

export interface LocationInventory {
  locationId: string;
  items: Array<{
    itemId: string;
    itemName: string;
    quantity: number;
    reorderLevel: number;
    supplier: string;
  }>;
  lastUpdated: Date;
}

export interface LocationStaff {
  locationId: string;
  staffMembers: Array<{
    id: string;
    name: string;
    role: string;
    joinDate: Date;
    performanceRating: number;
  }>;
}

class MultiLocationServiceClass {
  private locationsCache = new Map<string, LocationDetails>();
  private metricsCache = new Map<string, LocationMetrics>();
  private inventoryCache = new Map<string, LocationInventory>();
  private staffCache = new Map<string, LocationStaff>();

  // LOCATIONS
  async getBusinessLocations(businessId: string): Promise<LocationDetails[]> {
    try {
      const locations = Array.from(this.locationsCache.values()).filter(
        (l) => l.businessId === businessId,
      );

      if (locations.length === 0) {
        // Demo data
        return [
          {
            id: "loc1",
            businessId,
            name: `Business - Downtown`,
            address: "123 Main Street",
            city: "Bangalore",
            state: "Karnataka",
            pincode: "560001",
            latitude: 12.9716,
            longitude: 77.5946,
            phoneNumber: "+91 80123 45678",
            email: "downtown@business.com",
            openingDate: new Date(2020, 0, 15),
          },
          {
            id: "loc2",
            businessId,
            name: `Business - Whitefield`,
            address: "456 Tech Park",
            city: "Bangalore",
            state: "Karnataka",
            pincode: "560066",
            latitude: 12.9689,
            longitude: 77.7499,
            phoneNumber: "+91 80123 45679",
            email: "whitefield@business.com",
            openingDate: new Date(2021, 6, 10),
          },
        ];
      }

      return locations;
    } catch (error) {
      console.error("Failed to get business locations:", error);
      return [];
    }
  }

  async addLocation(
    locationData: Omit<LocationDetails, "id">,
  ): Promise<LocationDetails> {
    try {
      const location: LocationDetails = {
        ...locationData,
        id: `loc_${Date.now()}`,
      };

      this.locationsCache.set(location.id, location);
      return location;
    } catch (error) {
      console.error("Failed to add location:", error);
      return null as any;
    }
  }

  // METRICS
  async getLocationMetrics(
    locationId: string,
  ): Promise<LocationMetrics | null> {
    try {
      if (this.metricsCache.has(locationId)) {
        return this.metricsCache.get(locationId) || null;
      }

      const metrics: LocationMetrics = {
        locationId,
        revenue: 450000,
        orderCount: 1250,
        averageOrderValue: 360,
        customerCount: 890,
        averageRating: 4.6,
        peakHours: ["12:00-13:30", "19:00-21:00"],
        performanceVsChain: 12,
      };

      this.metricsCache.set(locationId, metrics);
      return metrics;
    } catch (error) {
      console.error("Failed to get location metrics:", error);
      return null;
    }
  }

  async getChainAnalytics(businessId: string): Promise<{
    totalLocations: number;
    totalRevenue: number;
    averagePerLocation: number;
    topPerformer: string;
    needsAttention: string[];
  }> {
    try {
      const locations = await this.getBusinessLocations(businessId);
      const metrics = await Promise.all(
        locations.map((l) => this.getLocationMetrics(l.id)),
      );

      const totalRevenue = metrics.reduce(
        (sum, m) => sum + (m?.revenue || 0),
        0,
      );
      const topPerformer = metrics.reduce(
        (best, m) => {
          if (!best) return m;
          if (!m) return best;
          return (m.revenue || 0) > (best.revenue || 0) ? m : best;
        },
        null as LocationMetrics | null,
      );

      return {
        totalLocations: locations.length,
        totalRevenue,
        averagePerLocation: totalRevenue / locations.length,
        topPerformer: topPerformer?.locationId || "",
        needsAttention: metrics
          .filter((m) => !m || m.performanceVsChain < -15)
          .map((m) => m?.locationId || ""),
      };
    } catch (error) {
      console.error("Failed to get chain analytics:", error);
      return {
        totalLocations: 0,
        totalRevenue: 0,
        averagePerLocation: 0,
        topPerformer: "",
        needsAttention: [],
      };
    }
  }

  // INVENTORY
  async getLocationInventory(
    locationId: string,
  ): Promise<LocationInventory | null> {
    try {
      if (this.inventoryCache.has(locationId)) {
        return this.inventoryCache.get(locationId) || null;
      }

      const inventory: LocationInventory = {
        locationId,
        items: [
          {
            itemId: "item1",
            itemName: "Flour",
            quantity: 50,
            reorderLevel: 20,
            supplier: "ABC Supplies",
          },
          {
            itemId: "item2",
            itemName: "Tomato Sauce",
            quantity: 30,
            reorderLevel: 15,
            supplier: "XYZ Foods",
          },
        ],
        lastUpdated: new Date(),
      };

      this.inventoryCache.set(locationId, inventory);
      return inventory;
    } catch (error) {
      console.error("Failed to get location inventory:", error);
      return null;
    }
  }

  async updateInventory(
    locationId: string,
    itemId: string,
    quantity: number,
  ): Promise<boolean> {
    try {
      const inventory = this.inventoryCache.get(locationId);
      if (inventory) {
        const item = inventory.items.find((i) => i.itemId === itemId);
        if (item) {
          item.quantity = quantity;
          item.quantity < item.reorderLevel &&
            console.log(
              `Low stock alert for ${item.itemName} at location ${locationId}`,
            );
          return true;
        }
      }
      return false;
    } catch (error) {
      console.error("Failed to update inventory:", error);
      return false;
    }
  }

  // STAFF
  async getLocationStaff(locationId: string): Promise<LocationStaff | null> {
    try {
      if (this.staffCache.has(locationId)) {
        return this.staffCache.get(locationId) || null;
      }

      const staff: LocationStaff = {
        locationId,
        staffMembers: [
          {
            id: "staff1",
            name: "Rajesh Kumar",
            role: "Manager",
            joinDate: new Date(2020, 0, 1),
            performanceRating: 4.8,
          },
          {
            id: "staff2",
            name: "Priya Singh",
            role: "Assistant",
            joinDate: new Date(2021, 6, 15),
            performanceRating: 4.5,
          },
          {
            id: "staff3",
            name: "Amit Patel",
            role: "Cashier",
            joinDate: new Date(2022, 3, 1),
            performanceRating: 4.2,
          },
        ],
      };

      this.staffCache.set(locationId, staff);
      return staff;
    } catch (error) {
      console.error("Failed to get location staff:", error);
      return null;
    }
  }

  clearCache(): void {
    this.locationsCache.clear();
    this.metricsCache.clear();
    this.inventoryCache.clear();
    this.staffCache.clear();
  }
}

export const multiLocationService = new MultiLocationServiceClass();
export { MultiLocationServiceClass };

