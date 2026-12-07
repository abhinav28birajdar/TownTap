/**
 * FAVORITES & WISHLIST SERVICE
 * Save favorite businesses, products, and create wishlists
 */

export interface FavoriteBusiness {
  businessId: string;
  businessName: string;
  rating: number;
  distance: number;
  imageUrl: string;
  category: string;
  savedAt: Date;
  isPinned: boolean;
}

export interface WishlistItem {
  id: string;
  userId: string;
  businessId: string;
  productId?: string;
  itemName: string;
  price: number;
  imageUrl: string;
  addedAt: Date;
  notifyOnDiscount: boolean;
  targetPrice?: number;
}

export interface Wishlist {
  id: string;
  userId: string;
  name: string;
  description: string;
  isPublic: boolean;
  items: WishlistItem[];
  createdAt: Date;
  totalValue: number;
  savingsPotential: number;
}

class FavoritesWishlistServiceClass {
  private favoritesCache = new Map<string, FavoriteBusiness[]>();
  private wishlistsCache = new Map<string, Wishlist[]>();

  // FAVORITES
  async getFavoritesBusinesses(userId: string): Promise<FavoriteBusiness[]> {
    if (this.favoritesCache.has(userId)) {
      return this.favoritesCache.get(userId) || [];
    }

    try {
      const favorites: FavoriteBusiness[] = [
        {
          businessId: 'business1',
          businessName: 'Pizza Palace',
          rating: 4.7,
          distance: 1.2,
          imageUrl: 'https://...',
          category: 'Restaurant',
          savedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000),
          isPinned: true,
        },
        {
          businessId: 'business2',
          businessName: 'Hair Salon Elite',
          rating: 4.5,
          distance: 2.5,
          imageUrl: 'https://...',
          category: 'Salon',
          savedAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
          isPinned: false,
        },
        {
          businessId: 'business3',
          businessName: 'Gym Fitness Plus',
          rating: 4.8,
          distance: 0.8,
          imageUrl: 'https://...',
          category: 'Fitness',
          savedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          isPinned: true,
        },
      ];

      this.favoritesCache.set(userId, favorites);
      return favorites;
    } catch (error) {
      console.error('Failed to get favorite businesses:', error);
      return [];
    }
  }

  async addToFavorites(userId: string, business: FavoriteBusiness): Promise<boolean> {
    try {
      const favorites = this.favoritesCache.get(userId) || [];
      if (!favorites.find((fav) => fav.businessId === business.businessId)) {
        favorites.push(business);
        this.favoritesCache.set(userId, favorites);
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to add to favorites:', error);
      return false;
    }
  }

  async removeFromFavorites(userId: string, businessId: string): Promise<boolean> {
    try {
      const favorites = this.favoritesCache.get(userId) || [];
      const filtered = favorites.filter((fav) => fav.businessId !== businessId);
      this.favoritesCache.set(userId, filtered);
      return true;
    } catch (error) {
      console.error('Failed to remove from favorites:', error);
      return false;
    }
  }

  async pinFavorite(userId: string, businessId: string): Promise<boolean> {
    try {
      const favorites = this.favoritesCache.get(userId) || [];
      const business = favorites.find((fav) => fav.businessId === businessId);
      if (business) {
        business.isPinned = !business.isPinned;
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to pin favorite:', error);
      return false;
    }
  }

  async isFavorite(userId: string, businessId: string): Promise<boolean> {
    try {
      const favorites = this.favoritesCache.get(userId) || [];
      return favorites.some((fav) => fav.businessId === businessId);
    } catch (error) {
      console.error('Failed to check favorite status:', error);
      return false;
    }
  }

  // WISHLISTS
  async getUserWishlists(userId: string): Promise<Wishlist[]> {
    if (this.wishlistsCache.has(userId)) {
      return this.wishlistsCache.get(userId) || [];
    }

    try {
      const wishlists: Wishlist[] = [
        {
          id: 'wishlist1',
          userId,
          name: 'Weekend Plans',
          description: 'Things to do this weekend',
          isPublic: false,
          items: [],
          createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000),
          totalValue: 5420,
          savingsPotential: 542,
        },
        {
          id: 'wishlist2',
          userId,
          name: 'Birthday Wishlist',
          description: 'Things I want for my birthday',
          isPublic: true,
          items: [],
          createdAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000),
          totalValue: 12500,
          savingsPotential: 1500,
        },
      ];

      this.wishlistsCache.set(userId, wishlists);
      return wishlists;
    } catch (error) {
      console.error('Failed to get wishlists:', error);
      return [];
    }
  }

  async createWishlist(userId: string, name: string, description: string): Promise<Wishlist | null> {
    try {
      const wishlists = this.wishlistsCache.get(userId) || [];
      const newWishlist: Wishlist = {
        id: `wishlist_${Date.now()}`,
        userId,
        name,
        description,
        isPublic: false,
        items: [],
        createdAt: new Date(),
        totalValue: 0,
        savingsPotential: 0,
      };
      wishlists.push(newWishlist);
      this.wishlistsCache.set(userId, wishlists);
      return newWishlist;
    } catch (error) {
      console.error('Failed to create wishlist:', error);
      return null;
    }
  }

  async addToWishlist(
    userId: string,
    wishlistId: string,
    item: WishlistItem
  ): Promise<boolean> {
    try {
      const wishlists = this.wishlistsCache.get(userId) || [];
      const wishlist = wishlists.find((wl) => wl.id === wishlistId);
      if (wishlist) {
        wishlist.items.push(item);
        wishlist.totalValue += item.price;
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to add to wishlist:', error);
      return false;
    }
  }

  async removeFromWishlist(userId: string, wishlistId: string, itemId: string): Promise<boolean> {
    try {
      const wishlists = this.wishlistsCache.get(userId) || [];
      const wishlist = wishlists.find((wl) => wl.id === wishlistId);
      if (wishlist) {
        const itemIndex = wishlist.items.findIndex((item) => item.id === itemId);
        if (itemIndex !== -1) {
          const item = wishlist.items[itemIndex];
          wishlist.totalValue -= item.price;
          wishlist.items.splice(itemIndex, 1);
          return true;
        }
      }
      return false;
    } catch (error) {
      console.error('Failed to remove from wishlist:', error);
      return false;
    }
  }

  async shareWishlist(userId: string, wishlistId: string): Promise<string | null> {
    try {
      // Generate share link
      // Return shareable URL
      return `https://localmart.app/wishlist/${wishlistId}`;
    } catch (error) {
      console.error('Failed to share wishlist:', error);
      return null;
    }
  }

  async notifyOnDiscount(userId: string, itemId: string, targetPrice: number): Promise<boolean> {
    try {
      // Set up price alert
      // Monitor for price drops
      return true;
    } catch (error) {
      console.error('Failed to set price alert:', error);
      return false;
    }
  }

  clearCache(): void {
    this.favoritesCache.clear();
    this.wishlistsCache.clear();
  }
}

export const favoritesWishlistService = new FavoritesWishlistServiceClass();
export { FavoritesWishlistServiceClass };
