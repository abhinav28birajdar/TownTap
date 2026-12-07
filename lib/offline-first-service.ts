/**
 * OFFLINE-FIRST & DATA SYNC SERVICE
 * Local data caching, sync queue, conflict resolution
 */

export interface LocalDataCache {
  key: string;
  data: any;
  timestamp: Date;
  ttl?: number; // time to live in seconds
  priority: 'critical' | 'high' | 'normal' | 'low';
}

export interface SyncQueueItem {
  id: string;
  action: 'create' | 'update' | 'delete';
  resource: string; // 'booking', 'review', 'message', etc
  resourceId: string;
  payload: any;
  queuedAt: Date;
  retries: number;
  lastError?: string;
  status: 'pending' | 'syncing' | 'synced' | 'failed';
}

export interface ConflictResolution {
  id: string;
  resource: string;
  resourceId: string;
  localVersion: any;
  serverVersion: any;
  resolvedVersion: any;
  resolvedBy: 'manual' | 'server_preference' | 'local_preference' | 'merge';
  resolvedAt: Date;
}

export interface DataUsage {
  cached: number; // in MB
  synced: number; // in MB
  pending: number; // in MB
  lastSyncAt?: Date;
  syncProgress: number; // 0-100
}

class OfflineFirstServiceClass {
  private cacheMap = new Map<string, LocalDataCache>();
  private syncQueue: SyncQueueItem[] = [];
  private conflictsMap = new Map<string, ConflictResolution>();
  private isSyncing = false;

  // CACHE OPERATIONS
  async cacheData(key: string, data: any, ttl?: number, priority: LocalDataCache['priority'] = 'normal'): Promise<void> {
    try {
      const cacheItem: LocalDataCache = {
        key,
        data,
        timestamp: new Date(),
        ttl,
        priority,
      };

      this.cacheMap.set(key, cacheItem);
      console.log(`Data cached: ${key}`);
    } catch (error) {
      console.error('Failed to cache data:', error);
    }
  }

  async getCachedData(key: string): Promise<any | null> {
    try {
      const item = this.cacheMap.get(key);

      if (!item) {
        return null;
      }

      // Check TTL
      if (item.ttl) {
        const ageInSeconds = (Date.now() - item.timestamp.getTime()) / 1000;
        if (ageInSeconds > item.ttl) {
          this.cacheMap.delete(key);
          return null;
        }
      }

      return item.data;
    } catch (error) {
      console.error('Failed to get cached data:', error);
      return null;
    }
  }

  async clearCache(pattern?: string): Promise<number> {
    try {
      if (!pattern) {
        const count = this.cacheMap.size;
        this.cacheMap.clear();
        return count;
      }

      let cleared = 0;
      for (const [key] of this.cacheMap) {
        if (key.match(pattern)) {
          this.cacheMap.delete(key);
          cleared++;
        }
      }

      return cleared;
    } catch (error) {
      console.error('Failed to clear cache:', error);
      return 0;
    }
  }

  // SYNC QUEUE
  async queueAction(
    action: SyncQueueItem['action'],
    resource: string,
    resourceId: string,
    payload: any
  ): Promise<string> {
    try {
      const item: SyncQueueItem = {
        id: `sync_${Date.now()}`,
        action,
        resource,
        resourceId,
        payload,
        queuedAt: new Date(),
        retries: 0,
        status: 'pending',
      };

      this.syncQueue.push(item);
      console.log(`Action queued: ${action} ${resource}/${resourceId}`);

      return item.id;
    } catch (error) {
      console.error('Failed to queue action:', error);
      return '';
    }
  }

  async getSyncQueue(): Promise<SyncQueueItem[]> {
    try {
      return [...this.syncQueue];
    } catch (error) {
      console.error('Failed to get sync queue:', error);
      return [];
    }
  }

  async startSync(): Promise<{ successful: number; failed: number; conflicts: number }> {
    try {
      if (this.isSyncing) {
        return { successful: 0, failed: 0, conflicts: 0 };
      }

      this.isSyncing = true;

      let successful = 0;
      let failed = 0;
      let conflicts = 0;

      for (const item of this.syncQueue) {
        if (item.status === 'pending' || item.status === 'failed') {
          try {
            item.status = 'syncing';

            // Simulate sync operation
            if (Math.random() > 0.9 && item.retries < 2) {
              // Simulate occasional failures
              throw new Error('Network error');
            }

            item.status = 'synced';
            successful++;
          } catch (error) {
            item.retries++;
            item.lastError = (error as Error).message;

            if (item.retries >= 3) {
              item.status = 'failed';
              failed++;
            } else {
              item.status = 'pending';
            }
          }
        }
      }

      // Remove synced items after 24 hours
      this.syncQueue = this.syncQueue.filter((item) => {
        const ageInHours = (Date.now() - item.queuedAt.getTime()) / (1000 * 60 * 60);
        return item.status !== 'synced' || ageInHours < 24;
      });

      this.isSyncing = false;

      return { successful, failed, conflicts };
    } catch (error) {
      console.error('Failed to start sync:', error);
      this.isSyncing = false;
      return { successful: 0, failed: 0, conflicts: 0 };
    }
  }

  async getSyncProgress(): Promise<number> {
    try {
      if (this.syncQueue.length === 0) return 100;

      const synced = this.syncQueue.filter((item) => item.status === 'synced').length;
      return Math.round((synced / this.syncQueue.length) * 100);
    } catch (error) {
      console.error('Failed to get sync progress:', error);
      return 0;
    }
  }

  // CONFLICT RESOLUTION
  async recordConflict(
    resource: string,
    resourceId: string,
    localVersion: any,
    serverVersion: any
  ): Promise<ConflictResolution> {
    try {
      const resolution: ConflictResolution = {
        id: `conflict_${Date.now()}`,
        resource,
        resourceId,
        localVersion,
        serverVersion,
        resolvedVersion: serverVersion, // default to server
        resolvedBy: 'server_preference',
        resolvedAt: new Date(),
      };

      this.conflictsMap.set(resolution.id, resolution);
      return resolution;
    } catch (error) {
      console.error('Failed to record conflict:', error);
      return null as any;
    }
  }

  async resolveConflict(
    conflictId: string,
    resolution: any,
    method: ConflictResolution['resolvedBy']
  ): Promise<boolean> {
    try {
      const conflict = this.conflictsMap.get(conflictId);
      if (!conflict) return false;

      conflict.resolvedVersion = resolution;
      conflict.resolvedBy = method;
      return true;
    } catch (error) {
      console.error('Failed to resolve conflict:', error);
      return false;
    }
  }

  async getPendingConflicts(): Promise<ConflictResolution[]> {
    try {
      return Array.from(this.conflictsMap.values());
    } catch (error) {
      console.error('Failed to get pending conflicts:', error);
      return [];
    }
  }

  // DATA USAGE
  async getDataUsage(): Promise<DataUsage> {
    try {
      let cached = 0;
      let pending = 0;

      // Estimate cache size
      for (const item of this.cacheMap.values()) {
        const size = JSON.stringify(item.data).length / (1024 * 1024); // in MB
        cached += size;
      }

      // Estimate queue size
      for (const item of this.syncQueue) {
        if (item.status === 'pending') {
          const size = JSON.stringify(item.payload).length / (1024 * 1024);
          pending += size;
        }
      }

      return {
        cached: Math.round(cached * 100) / 100,
        synced: 0, // would track total synced
        pending: Math.round(pending * 100) / 100,
        lastSyncAt: new Date(),
        syncProgress: await this.getSyncProgress(),
      };
    } catch (error) {
      console.error('Failed to get data usage:', error);
      return { cached: 0, synced: 0, pending: 0, syncProgress: 0 };
    }
  }

  async clearOldCache(maxAgeHours: number = 24): Promise<number> {
    try {
      let cleared = 0;
      const cutoffTime = Date.now() - maxAgeHours * 60 * 60 * 1000;

      for (const [key, item] of this.cacheMap) {
        if (item.timestamp.getTime() < cutoffTime && item.priority !== 'critical') {
          this.cacheMap.delete(key);
          cleared++;
        }
      }

      return cleared;
    } catch (error) {
      console.error('Failed to clear old cache:', error);
      return 0;
    }
  }

  // HELPERS
  async isOnline(): Promise<boolean> {
    // In real app, check network connectivity
    return true;
  }

  async getQueueStats(): Promise<{ total: number; pending: number; failed: number; synced: number }> {
    try {
      return {
        total: this.syncQueue.length,
        pending: this.syncQueue.filter((item) => item.status === 'pending').length,
        failed: this.syncQueue.filter((item) => item.status === 'failed').length,
        synced: this.syncQueue.filter((item) => item.status === 'synced').length,
      };
    } catch (error) {
      console.error('Failed to get queue stats:', error);
      return { total: 0, pending: 0, failed: 0, synced: 0 };
    }
  }
}

export const offlineFirstService = new OfflineFirstServiceClass();
export { OfflineFirstServiceClass };
