/**
 * Advanced Utilities for LocalMart 3.0
 * Common functions, validators, and helpers
 */

import AsyncStorage from "@react-native-async-storage/async-storage";

/**
 * Distance & Location Utilities
 */
export const LocationUtils = {
  // Calculate distance between two coordinates (Haversine formula)
  calculateDistance(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const R = 6371; // Earth's radius in km
    const dLat = ((lat2 - lat1) * Math.PI) / 180;
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
  },

  // Get bearing between two coordinates
  calculateBearing(
    lat1: number,
    lon1: number,
    lat2: number,
    lon2: number,
  ): number {
    const dLon = ((lon2 - lon1) * Math.PI) / 180;
    const y = Math.sin(dLon) * Math.cos((lat2 * Math.PI) / 180);
    const x =
      Math.cos((lat1 * Math.PI) / 180) * Math.sin((lat2 * Math.PI) / 180) -
      Math.sin((lat1 * Math.PI) / 180) *
        Math.cos((lat2 * Math.PI) / 180) *
        Math.cos(dLon);
    return Math.atan2(y, x);
  },

  // Format distance for display
  formatDistance(km: number): string {
    if (km < 1) {
      return `${Math.round(km * 1000)} m`;
    }
    return `${km.toFixed(1)} km`;
  },
};

/**
 * Payment & Currency Utilities
 */
export const PaymentUtils = {
  // Format currency
  formatCurrency(amount: number, currency: string = "INR"): string {
    const formatter = new Intl.NumberFormat("en-IN", {
      style: "currency",
      currency,
      minimumFractionDigits: 0,
    });
    return formatter.format(amount);
  },

  // Calculate tax
  calculateTax(amount: number, taxRate: number = 18): number {
    return Math.round((amount * taxRate) / 100);
  },

  // Calculate discount
  calculateDiscount(originalPrice: number, discountPercent: number): number {
    return Math.round((originalPrice * discountPercent) / 100);
  },

  // Apply coupon
  applyCoupon(
    totalAmount: number,
    couponCode: string,
    couponDiscount: number,
  ): {
    originalAmount: number;
    discount: number;
    finalAmount: number;
  } {
    const discount = this.calculateDiscount(totalAmount, couponDiscount);
    return {
      originalAmount: totalAmount,
      discount,
      finalAmount: totalAmount - discount,
    };
  },
};

/**
 * Time & Date Utilities
 */
export const TimeUtils = {
  // Format time to display
  formatTime(date: Date | string): string {
    const d = typeof date === "string" ? new Date(date) : date;
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "just now";
    if (diffMins < 60) return `${diffMins}m ago`;
    if (diffHours < 24) return `${diffHours}h ago`;
    if (diffDays < 7) return `${diffDays}d ago`;

    return d.toLocaleDateString();
  },

  // Get business hours status
  getBusinessHoursStatus(
    openTime: string,
    closeTime: string,
  ): {
    isOpen: boolean;
    nextChange: string;
    message: string;
  } {
    const now = new Date();
    const [openHour, openMin] = openTime.split(":").map(Number);
    const [closeHour, closeMin] = closeTime.split(":").map(Number);

    const openDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      openHour,
      openMin,
    );
    const closeDate = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      closeHour,
      closeMin,
    );

    const isOpen = now >= openDate && now < closeDate;
    const nextChange = isOpen
      ? closeDate.toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        })
      : openDate.toLocaleTimeString("en-IN", {
          hour: "2-digit",
          minute: "2-digit",
        });

    return {
      isOpen,
      nextChange,
      message: isOpen ? `Closes at ${nextChange}` : `Opens at ${nextChange}`,
    };
  },

  // Get estimated delivery time
  estimateDeliveryTime(distance: number, avgSpeedKmh: number = 25): number {
    return Math.ceil((distance / avgSpeedKmh) * 60);
  },
};

/**
 * Rating & Review Utilities
 */
export const RatingUtils = {
  // Get rating color
  getRatingColor(rating: number): string {
    if (rating >= 4.5) return "#10B981"; // Green
    if (rating >= 4) return "#3B82F6"; // Blue
    if (rating >= 3.5) return "#F59E0B"; // Amber
    return "#EF4444"; // Red
  },

  // Get rating label
  getRatingLabel(rating: number): string {
    if (rating >= 4.5) return "Excellent";
    if (rating >= 4) return "Very Good";
    if (rating >= 3.5) return "Good";
    if (rating >= 3) return "Average";
    return "Poor";
  },

  // Calculate average rating
  calculateAverageRating(reviews: Array<{ rating: number }>): number {
    if (reviews.length === 0) return 0;
    const sum = reviews.reduce((acc, review) => acc + review.rating, 0);
    return Math.round((sum / reviews.length) * 10) / 10;
  },

  // Get rating distribution
  getRatingDistribution(
    reviews: Array<{ rating: number }>,
  ): Record<number, number> {
    const distribution: Record<number, number> = {
      1: 0,
      2: 0,
      3: 0,
      4: 0,
      5: 0,
    };
    reviews.forEach((review) => {
      distribution[review.rating] = (distribution[review.rating] || 0) + 1;
    });
    return distribution;
  },
};

/**
 * Search & Filter Utilities
 */
export const SearchUtils = {
  // Fuzzy search
  fuzzySearch(query: string, items: any[], key: string = "name"): any[] {
    const queryLower = query.toLowerCase();
    return items.filter((item) =>
      item[key]?.toLowerCase().includes(queryLower),
    );
  },

  // Filter by multiple criteria
  filterByCriteria(items: any[], criteria: Record<string, any>): any[] {
    return items.filter((item) =>
      Object.entries(criteria).every(([key, value]) => {
        if (Array.isArray(value)) {
          return value.includes(item[key]);
        }
        if (
          typeof value === "object" &&
          value.min !== undefined &&
          value.max !== undefined
        ) {
          return item[key] >= value.min && item[key] <= value.max;
        }
        return item[key] === value;
      }),
    );
  },

  // Sort items
  sortItems(items: any[], key: string, order: "asc" | "desc" = "asc"): any[] {
    return [...items].sort((a, b) => {
      const aVal = a[key];
      const bVal = b[key];
      if (order === "asc") {
        return aVal > bVal ? 1 : -1;
      }
      return aVal < bVal ? 1 : -1;
    });
  },
};

/**
 * Cache Management
 */
export const CacheManager = {
  // Set cache
  async setCache(
    key: string,
    data: any,
    ttlMinutes: number = 60,
  ): Promise<void> {
    const expiry = Date.now() + ttlMinutes * 60 * 1000;
    await AsyncStorage.setItem(
      `cache_${key}`,
      JSON.stringify({ data, expiry }),
    );
  },

  // Get cache
  async getCache(key: string): Promise<any | null> {
    const cached = await AsyncStorage.getItem(`cache_${key}`);
    if (!cached) return null;

    const { data, expiry } = JSON.parse(cached);
    if (Date.now() > expiry) {
      await AsyncStorage.removeItem(`cache_${key}`);
      return null;
    }

    return data;
  },

  // Clear cache
  async clearCache(key?: string): Promise<void> {
    if (key) {
      await AsyncStorage.removeItem(`cache_${key}`);
    } else {
      const keys = await AsyncStorage.getAllKeys();
      const cacheKeys = keys.filter((k: string) => k.startsWith("cache_"));
      await AsyncStorage.multiRemove(cacheKeys);
    }
  },
};

/**
 * Validation Utilities
 */
export const ValidationUtils = {
  // Validate email
  isValidEmail(email: string): boolean {
    const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return regex.test(email);
  },

  // Validate phone
  isValidPhone(phone: string): boolean {
    const regex = /^[0-9]{10}$/;
    return regex.test(phone.replace(/\D/g, ""));
  },

  // Validate UPI
  isValidUPI(upi: string): boolean {
    const regex = /^[a-zA-Z0-9._-]+@[a-zA-Z]+$/;
    return regex.test(upi);
  },

  // Validate pincode
  isValidPincode(pincode: string): boolean {
    const regex = /^[0-9]{6}$/;
    return regex.test(pincode);
  },

  // Validate password strength
  getPasswordStrength(password: string): "weak" | "medium" | "strong" {
    let strength = 0;
    if (password.length >= 8) strength++;
    if (/[a-z]/.test(password) && /[A-Z]/.test(password)) strength++;
    if (/\d/.test(password)) strength++;
    if (/[^a-zA-Z0-9]/.test(password)) strength++;

    if (strength <= 1) return "weak";
    if (strength <= 2) return "medium";
    return "strong";
  },
};

/**
 * Image Utilities
 */
export const ImageUtils = {
  // Get image size
  getImageSize(width: number, height: number, maxWidth: number): number {
    return (height / width) * maxWidth;
  },

  // Format image URL with size
  formatImageUrl(url: string, width: number, height: number): string {
    // Add parameters for image optimization if using a CDN
    return `${url}?w=${width}&h=${height}&fit=crop`;
  },

  // Get placeholder color based on name
  getPlaceholderColor(name: string): string {
    const colors = [
      "#FF6B6B",
      "#4ECDC4",
      "#45B7D1",
      "#FFA07A",
      "#98D8C8",
      "#F7DC6F",
      "#BB8FCE",
      "#85C1E2",
    ];
    const charCode = (name.charCodeAt(0) || 0) + (name.length || 0);
    return colors[charCode % colors.length];
  },
};

/**
 * Error Handling
 */
export const ErrorHandler = {
  // Format error message
  formatErrorMessage(error: any): string {
    if (typeof error === "string") return error;
    if (error?.message) return error.message;
    if (error?.error?.message) return error.error.message;
    return "Something went wrong. Please try again.";
  },

  // Retry with exponential backoff
  async retryWithBackoff<T>(
    fn: () => Promise<T>,
    maxRetries: number = 3,
    delay: number = 1000,
  ): Promise<T> {
    for (let i = 0; i < maxRetries; i++) {
      try {
        return await fn();
      } catch (error) {
        if (i === maxRetries - 1) throw error;
        await new Promise((resolve) =>
          setTimeout(resolve, delay * Math.pow(2, i)),
        );
      }
    }
    throw new Error("Max retries reached");
  },
};

export default {
  LocationUtils,
  PaymentUtils,
  TimeUtils,
  RatingUtils,
  SearchUtils,
  CacheManager,
  ValidationUtils,
  ImageUtils,
  ErrorHandler,
};
