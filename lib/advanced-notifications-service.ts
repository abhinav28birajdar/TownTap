/**
 * ADVANCED NOTIFICATIONS SERVICE
 * Multi-channel notifications with smart scheduling
 */

export type NotificationChannel = 'push' | 'email' | 'sms' | 'in-app';
export type NotificationPriority = 'low' | 'normal' | 'high' | 'urgent';

export interface NotificationPreference {
  userId: string;
  channels: Record<NotificationChannel, boolean>;
  categories: Record<string, boolean>;
  quietHours?: { start: string; end: string }; // HH:MM format
  frequencyCap?: number; // max notifications per day
  allowMarketing: boolean;
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  body: string;
  category: string; // 'order', 'promo', 'message', 'alert', 'system'
  channels: NotificationChannel[];
  priority: NotificationPriority;
  scheduledAt?: Date;
  sentAt?: Date;
  readAt?: Date;
  actionUrl?: string;
  imageUrl?: string;
  data: Record<string, any>;
  isRead: boolean;
}

export interface NotificationTemplate {
  id: string;
  name: string;
  title: string;
  body: string;
  category: string;
  variables: string[];
  defaultChannels: NotificationChannel[];
}

class AdvancedNotificationsServiceClass {
  private notificationsCache = new Map<string, Notification[]>();
  private preferencesCache = new Map<string, NotificationPreference>();
  private templatesCache = new Map<string, NotificationTemplate>();

  // SEND NOTIFICATIONS
  async sendNotification(
    userId: string,
    title: string,
    body: string,
    category: string = 'alert',
    options?: {
      channels?: NotificationChannel[];
      priority?: NotificationPriority;
      actionUrl?: string;
      imageUrl?: string;
      data?: Record<string, any>;
    }
  ): Promise<string> {
    try {
      const preferences = await this.getPreferences(userId);

      // Check quiet hours
      if (!this.isQuietHours(preferences)) {
        // Check frequency cap
        const totalToday = await this.getNotificationCountToday(userId);
        if (totalToday >= (preferences.frequencyCap || 50)) {
          return 'notification_capped';
        }

        // Check category preference
        if (!preferences.categories[category]) {
          return 'category_disabled';
        }

        // Determine channels based on preferences and options
        const channels = (options?.channels || ['push']).filter((c) => preferences.channels[c]);

        if (channels.length === 0) {
          return 'no_channels_available';
        }

        // Create notification
        const notification: Notification = {
          id: `notif_${Date.now()}`,
          userId,
          title,
          body,
          category,
          channels,
          priority: options?.priority || 'normal',
          sentAt: new Date(),
          actionUrl: options?.actionUrl,
          imageUrl: options?.imageUrl,
          data: options?.data || {},
          isRead: false,
        };

        // Cache notification
        const userNotis = this.notificationsCache.get(userId) || [];
        userNotis.push(notification);
        this.notificationsCache.set(userId, userNotis);

        // Send via appropriate channels
        for (const channel of channels) {
          await this.sendViaChannel(userId, notification, channel);
        }

        return notification.id;
      }

      return 'quiet_hours';
    } catch (error) {
      console.error('Failed to send notification:', error);
      return '';
    }
  }

  private async sendViaChannel(
    userId: string,
    notification: Notification,
    channel: NotificationChannel
  ): Promise<boolean> {
    try {
      switch (channel) {
        case 'push':
          // Send push notification via FCM/APNS
          console.log(`[PUSH] ${notification.title}: ${notification.body}`);
          break;
        case 'email':
          // Send email
          console.log(`[EMAIL] to ${userId}: ${notification.title}`);
          break;
        case 'sms':
          // Send SMS
          console.log(`[SMS] to ${userId}: ${notification.body}`);
          break;
        case 'in-app':
          // Store in-app only
          console.log(`[IN-APP] ${notification.title}`);
          break;
      }
      return true;
    } catch (error) {
      console.error(`Failed to send via ${channel}:`, error);
      return false;
    }
  }

  // NOTIFICATION TEMPLATES
  async sendFromTemplate(
    userId: string,
    templateId: string,
    variables?: Record<string, string>
  ): Promise<string> {
    try {
      const template = this.templatesCache.get(templateId);
      if (!template) {
        return 'template_not_found';
      }

      // Replace variables in template
      let title = template.title;
      let body = template.body;

      if (variables) {
        Object.entries(variables).forEach(([key, value]) => {
          title = title.replace(`{{${key}}}`, value);
          body = body.replace(`{{${key}}}`, value);
        });
      }

      return this.sendNotification(userId, title, body, template.category, {
        channels: template.defaultChannels,
      });
    } catch (error) {
      console.error('Failed to send from template:', error);
      return '';
    }
  }

  async createTemplate(name: string, template: Omit<NotificationTemplate, 'id'>): Promise<string> {
    try {
      const id = `template_${Date.now()}`;
      const newTemplate: NotificationTemplate = { ...template, id };
      this.templatesCache.set(id, newTemplate);
      return id;
    } catch (error) {
      console.error('Failed to create template:', error);
      return '';
    }
  }

  // USER NOTIFICATIONS
  async getUserNotifications(userId: string, limit: number = 20): Promise<Notification[]> {
    try {
      const notifications = this.notificationsCache.get(userId) || [];
      return notifications.slice(-limit).reverse();
    } catch (error) {
      console.error('Failed to get user notifications:', error);
      return [];
    }
  }

  async getUnreadCount(userId: string): Promise<number> {
    try {
      const notifications = this.notificationsCache.get(userId) || [];
      return notifications.filter((n) => !n.isRead).length;
    } catch (error) {
      console.error('Failed to get unread count:', error);
      return 0;
    }
  }

  async markAsRead(userId: string, notificationId: string): Promise<boolean> {
    try {
      const notifications = this.notificationsCache.get(userId) || [];
      const notification = notifications.find((n) => n.id === notificationId);
      if (notification) {
        notification.isRead = true;
        notification.readAt = new Date();
        return true;
      }
      return false;
    } catch (error) {
      console.error('Failed to mark as read:', error);
      return false;
    }
  }

  async markAllAsRead(userId: string): Promise<boolean> {
    try {
      const notifications = this.notificationsCache.get(userId) || [];
      notifications.forEach((n) => {
        n.isRead = true;
        n.readAt = new Date();
      });
      return true;
    } catch (error) {
      console.error('Failed to mark all as read:', error);
      return false;
    }
  }

  async deleteNotification(userId: string, notificationId: string): Promise<boolean> {
    try {
      let notifications = this.notificationsCache.get(userId) || [];
      notifications = notifications.filter((n) => n.id !== notificationId);
      this.notificationsCache.set(userId, notifications);
      return true;
    } catch (error) {
      console.error('Failed to delete notification:', error);
      return false;
    }
  }

  // PREFERENCES
  async getPreferences(userId: string): Promise<NotificationPreference> {
    if (this.preferencesCache.has(userId)) {
      return this.preferencesCache.get(userId)!;
    }

    try {
      const preferences: NotificationPreference = {
        userId,
        channels: {
          push: true,
          email: true,
          sms: false,
          'in-app': true,
        },
        categories: {
          order: true,
          promo: true,
          message: true,
          alert: true,
          system: true,
        },
        quietHours: { start: '22:00', end: '07:00' },
        frequencyCap: 50,
        allowMarketing: true,
      };

      this.preferencesCache.set(userId, preferences);
      return preferences;
    } catch (error) {
      console.error('Failed to get preferences:', error);
      return {
        userId,
        channels: { push: true, email: true, sms: false, 'in-app': true },
        categories: { order: true, promo: true, message: true, alert: true, system: true },
        allowMarketing: false,
      };
    }
  }

  async updatePreferences(userId: string, updates: Partial<NotificationPreference>): Promise<boolean> {
    try {
      const preferences = await this.getPreferences(userId);
      const updated = { ...preferences, userId, ...updates };
      this.preferencesCache.set(userId, updated);
      return true;
    } catch (error) {
      console.error('Failed to update preferences:', error);
      return false;
    }
  }

  // BULK NOTIFICATIONS
  async sendBulkNotification(
    userIds: string[],
    title: string,
    body: string,
    category: string = 'alert'
  ): Promise<{ successful: number; failed: number }> {
    try {
      let successful = 0;
      let failed = 0;

      for (const userId of userIds) {
        const result = await this.sendNotification(userId, title, body, category);
        if (result && result !== 'quiet_hours' && result !== 'category_disabled') {
          successful++;
        } else {
          failed++;
        }
      }

      return { successful, failed };
    } catch (error) {
      console.error('Failed to send bulk notifications:', error);
      return { successful: 0, failed: userIds.length };
    }
  }

  // HELPER METHODS
  private isQuietHours(preferences: NotificationPreference): boolean {
    if (!preferences.quietHours) return false;

    const now = new Date();
    const hours = now.getHours();
    const minutes = now.getMinutes();
    const currentTime = `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`;

    const start = preferences.quietHours.start;
    const end = preferences.quietHours.end;

    if (start < end) {
      return currentTime >= start && currentTime < end;
    } else {
      // Overnight quiet hours
      return currentTime >= start || currentTime < end;
    }
  }

  private async getNotificationCountToday(userId: string): Promise<number> {
    try {
      const notifications = this.notificationsCache.get(userId) || [];
      const today = new Date();
      today.setHours(0, 0, 0, 0);

      return notifications.filter((n) => n.sentAt && n.sentAt >= today).length;
    } catch (error) {
      console.error('Failed to get notification count:', error);
      return 0;
    }
  }

  clearCache(): void {
    this.notificationsCache.clear();
    this.preferencesCache.clear();
    this.templatesCache.clear();
  }
}

export const advancedNotificationsService = new AdvancedNotificationsServiceClass();
export { AdvancedNotificationsServiceClass };
