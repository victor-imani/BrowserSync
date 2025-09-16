// Storage utility for Kenya Deal Compass extension
export class StorageManager {
  constructor() {
    this.prefix = 'dealCompass_';
  }

  // Get user preferences
  async getPreferences() {
    try {
      const result = await chrome.storage.sync.get(`${this.prefix}preferences`);
      return result[`${this.prefix}preferences`] || this.getDefaultPreferences();
    } catch (error) {
      console.error('Failed to get preferences:', error);
      return this.getDefaultPreferences();
    }
  }

  // Set user preferences
  async setPreferences(preferences) {
    try {
      await chrome.storage.sync.set({
        [`${this.prefix}preferences`]: preferences
      });
      return true;
    } catch (error) {
      console.error('Failed to set preferences:', error);
      throw error;
    }
  }

  // Get default preferences
  getDefaultPreferences() {
    return {
      language: 'en',
      location: 'nairobi',
      paymentMethods: ['mpesa', 'airtel'],
      notifications: {
        dealAlerts: true,
        priceDrops: true,
        weeklyDeals: false
      },
      minimumSavings: 0,
      autoShow: true,
      analytics: false,
      premium: false,
      version: '1.0.0'
    };
  }

  // Cache price comparison results
  async cacheComparison(productId, comparisonData) {
    try {
      const cacheKey = `${this.prefix}cache_${productId}`;
      const cacheData = {
        ...comparisonData,
        cachedAt: Date.now(),
        expiresAt: Date.now() + (30 * 60 * 1000) // 30 minutes
      };
      
      await chrome.storage.local.set({
        [cacheKey]: cacheData
      });
      
      // Clean up expired cache entries
      this.cleanupCache();
      
      return true;
    } catch (error) {
      console.error('Failed to cache comparison:', error);
      return false;
    }
  }

  // Get cached comparison data
  async getCachedComparison(productId) {
    try {
      const cacheKey = `${this.prefix}cache_${productId}`;
      const result = await chrome.storage.local.get(cacheKey);
      const cacheData = result[cacheKey];
      
      if (cacheData && cacheData.expiresAt > Date.now()) {
        return cacheData;
      }
      
      // Remove expired cache
      if (cacheData) {
        await chrome.storage.local.remove(cacheKey);
      }
      
      return null;
    } catch (error) {
      console.error('Failed to get cached comparison:', error);
      return null;
    }
  }

  // Clean up expired cache entries
  async cleanupCache() {
    try {
      const allItems = await chrome.storage.local.get();
      const cacheKeys = Object.keys(allItems).filter(key => 
        key.startsWith(`${this.prefix}cache_`)
      );
      
      const expiredKeys = [];
      const now = Date.now();
      
      for (const key of cacheKeys) {
        const item = allItems[key];
        if (!item.expiresAt || item.expiresAt <= now) {
          expiredKeys.push(key);
        }
      }
      
      if (expiredKeys.length > 0) {
        await chrome.storage.local.remove(expiredKeys);
      }
    } catch (error) {
      console.error('Failed to cleanup cache:', error);
    }
  }

  // Product alerts management
  async getProductAlerts() {
    try {
      const result = await chrome.storage.local.get(`${this.prefix}alerts`);
      return result[`${this.prefix}alerts`] || [];
    } catch (error) {
      console.error('Failed to get product alerts:', error);
      return [];
    }
  }

  async setProductAlerts(alerts) {
    try {
      await chrome.storage.local.set({
        [`${this.prefix}alerts`]: alerts
      });
      return true;
    } catch (error) {
      console.error('Failed to set product alerts:', error);
      throw error;
    }
  }

  async addProductAlert(alertData) {
    try {
      const alerts = await this.getProductAlerts();
      alerts.push({
        id: Date.now().toString(),
        ...alertData,
        createdAt: Date.now()
      });
      
      await this.setProductAlerts(alerts);
      return true;
    } catch (error) {
      console.error('Failed to add product alert:', error);
      throw error;
    }
  }

  async removeProductAlert(alertId) {
    try {
      const alerts = await this.getProductAlerts();
      const filteredAlerts = alerts.filter(alert => alert.id !== alertId);
      await this.setProductAlerts(filteredAlerts);
      return true;
    } catch (error) {
      console.error('Failed to remove product alert:', error);
      throw error;
    }
  }

  // Saved deals management
  async getSavedDeals() {
    try {
      const result = await chrome.storage.local.get(`${this.prefix}savedDeals`);
      return result[`${this.prefix}savedDeals`] || [];
    } catch (error) {
      console.error('Failed to get saved deals:', error);
      return [];
    }
  }

  async setSavedDeals(deals) {
    try {
      await chrome.storage.local.set({
        [`${this.prefix}savedDeals`]: deals
      });
      return true;
    } catch (error) {
      console.error('Failed to set saved deals:', error);
      throw error;
    }
  }

  async addSavedDeal(dealData) {
    try {
      const deals = await this.getSavedDeals();
      deals.push({
        id: Date.now().toString(),
        ...dealData,
        savedAt: Date.now()
      });
      
      await this.setSavedDeals(deals);
      return true;
    } catch (error) {
      console.error('Failed to add saved deal:', error);
      throw error;
    }
  }

  async removeSavedDeal(dealId) {
    try {
      const deals = await this.getSavedDeals();
      const filteredDeals = deals.filter(deal => deal.id !== dealId);
      await this.setSavedDeals(filteredDeals);
      return true;
    } catch (error) {
      console.error('Failed to remove saved deal:', error);
      throw error;
    }
  }

  // Deal check timestamps
  async getLastDealCheck() {
    try {
      const result = await chrome.storage.local.get(`${this.prefix}lastDealCheck`);
      return result[`${this.prefix}lastDealCheck`] || 0;
    } catch (error) {
      console.error('Failed to get last deal check:', error);
      return 0;
    }
  }

  async setLastDealCheck(timestamp) {
    try {
      await chrome.storage.local.set({
        [`${this.prefix}lastDealCheck`]: timestamp
      });
      return true;
    } catch (error) {
      console.error('Failed to set last deal check:', error);
      return false;
    }
  }

  // Usage analytics (if enabled)
  async recordUsage(event, data = {}) {
    try {
      const preferences = await this.getPreferences();
      if (!preferences.analytics) return;
      
      const usage = await this.getUsageData();
      usage.events.push({
        event,
        data,
        timestamp: Date.now()
      });
      
      // Keep only last 1000 events
      if (usage.events.length > 1000) {
        usage.events = usage.events.slice(-1000);
      }
      
      await chrome.storage.local.set({
        [`${this.prefix}usage`]: usage
      });
      
    } catch (error) {
      console.error('Failed to record usage:', error);
    }
  }

  async getUsageData() {
    try {
      const result = await chrome.storage.local.get(`${this.prefix}usage`);
      return result[`${this.prefix}usage`] || {
        events: [],
        installDate: Date.now()
      };
    } catch (error) {
      console.error('Failed to get usage data:', error);
      return { events: [], installDate: Date.now() };
    }
  }

  // Storage quota management
  async getStorageInfo() {
    try {
      const localQuota = await chrome.storage.local.getBytesInUse();
      const syncQuota = await chrome.storage.sync.getBytesInUse();
      
      return {
        local: {
          used: localQuota,
          available: chrome.storage.local.QUOTA_BYTES - localQuota
        },
        sync: {
          used: syncQuota,
          available: chrome.storage.sync.QUOTA_BYTES - syncQuota
        }
      };
    } catch (error) {
      console.error('Failed to get storage info:', error);
      return null;
    }
  }

  // Migration utilities
  async migrateData(fromVersion, toVersion) {
    try {
      console.log(`Migrating data from version ${fromVersion} to ${toVersion}`);
      
      // Add migration logic here as needed
      // For now, just ensure preferences have all required fields
      const preferences = await this.getPreferences();
      const defaultPrefs = this.getDefaultPreferences();
      
      // Merge with defaults to add any missing fields
      const migratedPrefs = { ...defaultPrefs, ...preferences, version: toVersion };
      await this.setPreferences(migratedPrefs);
      
      return true;
    } catch (error) {
      console.error('Failed to migrate data:', error);
      return false;
    }
  }

  // Clear all extension data
  async clearAllData() {
    try {
      const allItems = await chrome.storage.local.get();
      const extensionKeys = Object.keys(allItems).filter(key => 
        key.startsWith(this.prefix)
      );
      
      if (extensionKeys.length > 0) {
        await chrome.storage.local.remove(extensionKeys);
      }
      
      const syncItems = await chrome.storage.sync.get();
      const syncExtensionKeys = Object.keys(syncItems).filter(key => 
        key.startsWith(this.prefix)
      );
      
      if (syncExtensionKeys.length > 0) {
        await chrome.storage.sync.remove(syncExtensionKeys);
      }
      
      return true;
    } catch (error) {
      console.error('Failed to clear all data:', error);
      throw error;
    }
  }
}
