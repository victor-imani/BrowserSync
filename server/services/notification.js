// Notification service for Kenya Deal Compass
import { EventEmitter } from 'events';

export class NotificationService extends EventEmitter {
  constructor() {
    super();
    this.alerts = new Map(); // In production, this would be a database
    this.userReadStatus = new Map(); // Track what users have read
    this.feedback = new Map(); // Store user feedback
  }

  // Create a new price alert
  async createAlert(alertData) {
    try {
      const alert = {
        ...alertData,
        id: alertData.id || this.generateAlertId(),
        createdAt: Date.now(),
        lastChecked: null,
        triggered: false,
        isActive: true
      };
      
      this.alerts.set(alert.id, alert);
      
      // Emit event for real-time updates
      this.emit('alertCreated', alert);
      
      return alert;
    } catch (error) {
      console.error('Failed to create alert:', error);
      throw error;
    }
  }

  // Get alerts for a user
  async getUserAlerts(userId, activeOnly = true) {
    try {
      const userAlerts = Array.from(this.alerts.values())
        .filter(alert => alert.userId === userId)
        .filter(alert => !activeOnly || alert.isActive)
        .sort((a, b) => b.createdAt - a.createdAt);
      
      return userAlerts;
    } catch (error) {
      console.error('Failed to get user alerts:', error);
      return [];
    }
  }

  // Delete an alert
  async deleteAlert(alertId, userId) {
    try {
      const alert = this.alerts.get(alertId);
      
      if (!alert || alert.userId !== userId) {
        return false;
      }
      
      this.alerts.delete(alertId);
      this.emit('alertDeleted', { alertId, userId });
      
      return true;
    } catch (error) {
      console.error('Failed to delete alert:', error);
      return false;
    }
  }

  // Check all active alerts for price changes
  async checkAlerts() {
    const activeAlerts = Array.from(this.alerts.values())
      .filter(alert => alert.isActive && !alert.triggered);
    
    for (const alert of activeAlerts) {
      try {
        await this.checkSingleAlert(alert);
      } catch (error) {
        console.error(`Failed to check alert ${alert.id}:`, error);
      }
    }
  }

  // Check a single alert
  async checkSingleAlert(alert) {
    try {
      // In a real implementation, you'd fetch the current price from the scraper
      const currentPrice = await this.getCurrentPrice(alert.site, alert.productId);
      
      if (currentPrice && currentPrice <= alert.targetPrice) {
        await this.triggerAlert(alert, currentPrice);
      }
      
      // Update last checked time
      alert.lastChecked = Date.now();
      this.alerts.set(alert.id, alert);
      
    } catch (error) {
      console.error(`Failed to check alert ${alert.id}:`, error);
    }
  }

  // Trigger an alert when price target is met
  async triggerAlert(alert, newPrice) {
    try {
      alert.triggered = true;
      alert.triggeredAt = Date.now();
      alert.triggeredPrice = newPrice;
      alert.isActive = false;
      
      this.alerts.set(alert.id, alert);
      
      const notification = {
        type: 'price_drop',
        alertId: alert.id,
        userId: alert.userId,
        productName: alert.productName,
        originalPrice: alert.currentPrice,
        newPrice,
        savings: alert.currentPrice - newPrice,
        site: alert.site,
        timestamp: Date.now()
      };
      
      // Send notification via available channels
      await this.sendNotification(notification);
      
      this.emit('alertTriggered', { alert, notification });
      
    } catch (error) {
      console.error('Failed to trigger alert:', error);
    }
  }

  // Send notification through available channels
  async sendNotification(notification) {
    try {
      // Browser notification (if extension context)
      if (typeof chrome !== 'undefined' && chrome.notifications) {
        await this.sendBrowserNotification(notification);
      }
      
      // Email notification (if email provided)
      if (notification.email) {
        await this.sendEmailNotification(notification);
      }
      
      // Push notification (if push token provided)
      if (notification.pushToken) {
        await this.sendPushNotification(notification);
      }
      
    } catch (error) {
      console.error('Failed to send notification:', error);
    }
  }

  // Send browser notification
  async sendBrowserNotification(notification) {
    try {
      const notificationOptions = {
        type: 'basic',
        iconUrl: '/icons/icon48.png',
        title: this.getNotificationTitle(notification),
        message: this.getNotificationMessage(notification),
        buttons: [
          { title: 'View Deal' },
          { title: 'Dismiss' }
        ]
      };
      
      if (typeof chrome !== 'undefined' && chrome.notifications) {
        chrome.notifications.create(
          `deal_${notification.alertId}`,
          notificationOptions
        );
      }
      
    } catch (error) {
      console.error('Failed to send browser notification:', error);
    }
  }

  // Send email notification
  async sendEmailNotification(notification) {
    try {
      // In a real implementation, you'd use an email service like SendGrid
      console.log('Email notification would be sent:', notification);
      
      // Placeholder for email service integration
      const emailData = {
        to: notification.email,
        subject: this.getNotificationTitle(notification),
        html: this.generateEmailTemplate(notification)
      };
      
      // await emailService.send(emailData);
      
    } catch (error) {
      console.error('Failed to send email notification:', error);
    }
  }

  // Send push notification
  async sendPushNotification(notification) {
    try {
      // In a real implementation, you'd use FCM or similar service
      console.log('Push notification would be sent:', notification);
      
      // Placeholder for push service integration
      const pushData = {
        token: notification.pushToken,
        title: this.getNotificationTitle(notification),
        body: this.getNotificationMessage(notification),
        data: {
          alertId: notification.alertId,
          type: notification.type
        }
      };
      
      // await pushService.send(pushData);
      
    } catch (error) {
      console.error('Failed to send push notification:', error);
    }
  }

  // Mark deals as read for a user
  async markDealsAsRead(dealIds, userId) {
    try {
      if (!this.userReadStatus.has(userId)) {
        this.userReadStatus.set(userId, new Set());
      }
      
      const userReadSet = this.userReadStatus.get(userId);
      dealIds.forEach(dealId => userReadSet.add(dealId));
      
      this.emit('dealsMarkedRead', { dealIds, userId });
      
    } catch (error) {
      console.error('Failed to mark deals as read:', error);
    }
  }

  // Check if user has read a deal
  hasUserReadDeal(dealId, userId) {
    const userReadSet = this.userReadStatus.get(userId);
    return userReadSet ? userReadSet.has(dealId) : false;
  }

  // Submit feedback for a deal
  async submitFeedback(feedbackData) {
    try {
      const feedback = {
        ...feedbackData,
        id: this.generateFeedbackId(),
        timestamp: Date.now()
      };
      
      if (!this.feedback.has(feedback.dealId)) {
        this.feedback.set(feedback.dealId, []);
      }
      
      this.feedback.get(feedback.dealId).push(feedback);
      
      this.emit('feedbackSubmitted', feedback);
      
      return feedback;
    } catch (error) {
      console.error('Failed to submit feedback:', error);
      throw error;
    }
  }

  // Get feedback for a deal
  async getDealFeedback(dealId) {
    try {
      return this.feedback.get(dealId) || [];
    } catch (error) {
      console.error('Failed to get deal feedback:', error);
      return [];
    }
  }

  // Get current price (placeholder - would integrate with scraper service)
  async getCurrentPrice(site, productId) {
    try {
      // In a real implementation, this would call the scraper service
      // For now, return a random price change simulation
      const basePrice = 25000 + Math.random() * 50000;
      const variation = (Math.random() - 0.5) * 0.2; // ±10% variation
      return Math.floor(basePrice * (1 + variation));
    } catch (error) {
      console.error('Failed to get current price:', error);
      return null;
    }
  }

  // Generate notification title
  getNotificationTitle(notification) {
    switch (notification.type) {
      case 'price_drop':
        return '💰 Price Drop Alert!';
      case 'flash_sale':
        return '⚡ Flash Sale Alert!';
      case 'new_deal':
        return '🎯 New Deal Alert!';
      default:
        return '🔔 Deal Compass Alert';
    }
  }

  // Generate notification message
  getNotificationMessage(notification) {
    switch (notification.type) {
      case 'price_drop':
        return `${notification.productName} dropped to KSh ${notification.newPrice.toLocaleString()} (Save KSh ${notification.savings.toLocaleString()})`;
      case 'flash_sale':
        return `${notification.productName} - Limited time offer!`;
      case 'new_deal':
        return `New deal on ${notification.productName}`;
      default:
        return `Check out this deal on ${notification.productName}`;
    }
  }

  // Generate email template
  generateEmailTemplate(notification) {
    return `
      <!DOCTYPE html>
      <html>
      <head>
        <meta charset="utf-8">
        <title>${this.getNotificationTitle(notification)}</title>
        <style>
          body { font-family: Arial, sans-serif; line-height: 1.6; color: #333; }
          .container { max-width: 600px; margin: 0 auto; padding: 20px; }
          .header { background: linear-gradient(135deg, #ff6b35, #f7931e); color: white; padding: 20px; text-align: center; }
          .content { background: #f9f9f9; padding: 20px; }
          .deal-info { background: white; padding: 15px; margin: 10px 0; border-radius: 8px; }
          .price { font-size: 24px; font-weight: bold; color: #22c55e; }
          .savings { color: #22c55e; font-weight: bold; }
          .button { display: inline-block; background: #ff6b35; color: white; padding: 12px 24px; text-decoration: none; border-radius: 8px; margin: 10px 0; }
        </style>
      </head>
      <body>
        <div class="container">
          <div class="header">
            <h1>${this.getNotificationTitle(notification)}</h1>
          </div>
          <div class="content">
            <div class="deal-info">
              <h2>${notification.productName}</h2>
              <p class="price">New Price: KSh ${notification.newPrice?.toLocaleString()}</p>
              ${notification.savings ? `<p class="savings">You Save: KSh ${notification.savings.toLocaleString()}</p>` : ''}
              <p>Available at: ${notification.site}</p>
            </div>
            <a href="#" class="button">View Deal</a>
            <p style="font-size: 12px; color: #666; margin-top: 20px;">
              You received this email because you set up a price alert with Kenya Deal Compass.
              <a href="#">Unsubscribe</a>
            </p>
          </div>
        </div>
      </body>
      </html>
    `;
  }

  // Utility methods
  generateAlertId() {
    return `alert_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  generateFeedbackId() {
    return `feedback_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  // Cleanup expired alerts
  async cleanupExpiredAlerts(maxAge = 30 * 24 * 60 * 60 * 1000) { // 30 days
    const now = Date.now();
    
    for (const [alertId, alert] of this.alerts.entries()) {
      if (now - alert.createdAt > maxAge && !alert.triggered) {
        this.alerts.delete(alertId);
      }
    }
  }

  // Get notification statistics
  async getNotificationStats(userId) {
    const userAlerts = await this.getUserAlerts(userId, false);
    const triggeredAlerts = userAlerts.filter(alert => alert.triggered);
    
    return {
      totalAlerts: userAlerts.length,
      activeAlerts: userAlerts.filter(alert => alert.isActive).length,
      triggeredAlerts: triggeredAlerts.length,
      totalSavings: triggeredAlerts.reduce((sum, alert) => 
        sum + (alert.currentPrice - (alert.triggeredPrice || 0)), 0
      )
    };
  }
}
