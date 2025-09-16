// Background service worker for Kenya Deal Compass
// Simple implementation without ES6 imports for better compatibility

class BackgroundService {
  constructor() {
    this.baseUrl = 'http://localhost:5000';
    // Default notification icon used for all notifications to satisfy required properties
    // Prefer a PNG icon since some platforms have issues fetching SVGs for notifications
    this.notificationIcon = chrome.runtime && chrome.runtime.getURL
      ? chrome.runtime.getURL('icons/icon128.png')
      : 'icons/icon128.png';
    this.setupEventListeners();
    this.setupAlarms();
  }

  // Centralized notification helper to ensure required fields and safe fallbacks
  createNotification(id, opts = {}) {
    try {
      const nid = id || `notif_${Date.now()}`;
      const type = opts.type || 'basic';
      const iconUrl = opts.iconUrl || this.notificationIcon;
      const title = opts.title || 'Kenya Deal Compass';
      const message = opts.message || '';
      const contextMessage = opts.contextMessage || '';
      const buttons = Array.isArray(opts.buttons) ? opts.buttons : [];

      const options = { type, iconUrl, title, message };
      if (contextMessage) options.contextMessage = contextMessage;
      if (buttons.length) options.buttons = buttons;

      chrome.notifications.create(nid, options);
      return nid;
    } catch (err) {
      console.error('createNotification error', err);
      return null;
    }
  }

  setupEventListeners() {
    // Handle extension installation
    chrome.runtime.onInstalled.addListener(this.handleInstall.bind(this));
    
    // Handle messages from content scripts and popup
    chrome.runtime.onMessage.addListener(this.handleMessage.bind(this));
    
    // Handle alarm triggers for deal checking
    chrome.alarms.onAlarm.addListener(this.handleAlarm.bind(this));
    
    // Handle notification clicks
    chrome.notifications.onClicked.addListener(this.handleNotificationClick.bind(this));
  }

  async handleInstall(details) {
    if (details.reason === 'install') {
      // Set default preferences
      await chrome.storage.sync.set({
        'dealCompass_preferences': {
          language: 'en',
          location: 'nairobi',
          paymentMethods: ['mpesa', 'airtel'],
          notifications: {
            dealAlerts: true,
            priceDrops: true
          },
          premium: false
        }
      });
      
      // Create welcome notification (use helper)
      this.createNotification('welcome', {
        title: 'Welcome to Kenya Deal Compass!',
        message: 'Start saving money on your online purchases.'
      });
    }
  }

  async handleMessage(request, sender, sendResponse) {
    try {
      switch (request.action) {
        case 'detectProduct':
          const productData = await this.detectProduct(request.data);
          sendResponse({ success: true, data: productData });
          break;
          
        case 'comparePrices':
          const comparison = await this.comparePrices(request.productData);
          sendResponse({ success: true, data: comparison });
          break;
          
        case 'saveProductAlert':
          await this.saveProductAlert(request.productData);
          sendResponse({ success: true });
          break;
          
        case 'getDeals':
          const deals = await this.getActiveDeals();
          sendResponse({ success: true, data: deals });
          break;
          
        default:
          sendResponse({ success: false, error: 'Unknown action' });
      }
    } catch (error) {
      console.error('Background service error:', error);
      sendResponse({ success: false, error: error.message });
    }
    
    return true; // Keep message channel open for async response
  }

  async detectProduct(pageData) {
    try {
      const response = await fetch(`${this.baseUrl}/api/detect`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          url: pageData.url,
          title: pageData.title,
          price: pageData.price,
          image: pageData.image,
          site: pageData.site
        })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      return data;
    } catch (error) {
      console.error('Product detection failed:', error);
      throw new Error('Failed to detect product');
    }
  }

  async comparePrices(productData) {
    try {
      const preferences = await this.getPreferences();
      
      const response = await fetch(`${this.baseUrl}/api/compare`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          product: productData,
          location: preferences.location,
          paymentMethods: preferences.paymentMethods
        })
      });
      
      if (!response.ok) {
        throw new Error(`HTTP ${response.status}: ${response.statusText}`);
      }
      
      const data = await response.json();
      
      // Transform response to match content script expectations
      const transformedData = {
        currentPrice: data.currentPrice,
        currentSite: data.currentSite,
        betterDeals: data.alternatives || [],
        comparedAt: data.comparedAt,
        title: productData.title,
        productId: productData.id || Date.now().toString()
      };
      
      // Cache comparison results
      await this.cacheComparison(productData.id, transformedData);
      
      return transformedData;
    } catch (error) {
      console.error('Price comparison failed:', error);
      throw new Error('Failed to compare prices');
    }
  }

  async saveProductAlert(productData) {
    const alerts = await this.getProductAlerts();
    alerts.push({
      id: productData.id,
      name: productData.name,
      currentPrice: productData.price,
      targetPrice: productData.targetPrice,
      site: productData.site,
      createdAt: Date.now()
    });
    
    await chrome.storage.local.set({ 'dealCompass_alerts': alerts });
    
    // Set up periodic check for this product
    chrome.alarms.create(`alert_${productData.id}`, {
      delayInMinutes: 60,
      periodInMinutes: 60 * 6 // Check every 6 hours
    });
  }

  async getActiveDeals() {
    const maxAttempts = 3;
    const baseDelay = 1000; // 1s
    let attempt = 0;

    const preferences = await this.getPreferences();
    const url = new URL(`${this.baseUrl}/api/deals`);
    url.searchParams.set('location', preferences.location);
    url.searchParams.set('language', preferences.language);

    while (attempt < maxAttempts) {
      attempt += 1;
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 10000);

      try {
        const response = await fetch(url.toString(), { signal: controller.signal });
        clearTimeout(timeout);

        if (!response.ok) {
          console.warn(`getActiveDeals attempt ${attempt} non-OK response: ${response.status}`);
          // treat as transient for 5xx, otherwise bail
          if (response.status >= 500 && attempt < maxAttempts) {
            await new Promise(r => setTimeout(r, baseDelay * Math.pow(2, attempt - 1)));
            continue;
          }
          return [];
        }

          const data = await response.json();
          // Server returns { success:true, data:[...] } — return the data array when present
          if (data && Array.isArray(data.data)) {
            return data.data;
          }
          // If we got an unexpected shape, log a truncated payload for debugging
          if (data && !Array.isArray(data)) {
            this.logTruncatedPayload('getActiveDeals unexpected payload', data);
          }
          return Array.isArray(data) ? data : [];
      } catch (error) {
        clearTimeout(timeout);
        if (error && error.name === 'AbortError') {
          console.warn(`getActiveDeals attempt ${attempt} timed out`);
        } else {
          console.warn(`getActiveDeals attempt ${attempt} failed:`, error && error.message ? error.message : error);
        }

        if (attempt < maxAttempts) {
          // exponential backoff
          const delay = baseDelay * Math.pow(2, attempt - 1);
          await new Promise(r => setTimeout(r, delay));
          continue;
        }

        // All attempts failed — return empty list
        return [];
      }
    }

    return [];
  }

  setupAlarms() {
    // Check for deals every hour
    chrome.alarms.create('dealCheck', {
      delayInMinutes: 1,
      periodInMinutes: 60
    });
  }

  async handleAlarm(alarm) {
    if (alarm.name === 'dealCheck') {
      await this.checkForNewDeals();
    } else if (alarm.name.startsWith('alert_')) {
      const productId = alarm.name.split('_')[1];
      await this.checkProductPriceAlert(productId);
    }
  }

  async checkForNewDeals() {
    try {
      let deals = await this.getActiveDeals();
      const lastCheck = await this.getLastDealCheck();

      // Defensive: ensure deals is an array. Log unexpected shapes for debugging.
      if (!Array.isArray(deals)) {
        console.warn('checkForNewDeals expected deals to be an array, got unexpected shape');
        this.logTruncatedPayload('checkForNewDeals unexpected deals', deals);
        // Try to coerce common shapes: { data: [...] } or { deals: [...] }
        if (deals && Array.isArray(deals.data)) {
          deals = deals.data;
        } else if (deals && Array.isArray(deals.deals)) {
          deals = deals.deals;
        } else {
          // Not an array — bail out
          return;
        }
      }

      const newDeals = deals.filter(deal => deal.timestamp > lastCheck);
      
      for (const deal of newDeals) {
        if (deal.type === 'flash_sale' || deal.savings > 5000) {
          this.showDealNotification(deal);
        }
      }
      
      await chrome.storage.local.set({ 'dealCompass_lastCheck': Date.now() });
    } catch (error) {
      console.error('Deal check failed:', error);
    }
  }

  async checkProductPriceAlert(productId) {
    try {
      const alerts = await this.getProductAlerts();
      const alert = alerts.find(a => a.id === productId);
      
      if (!alert) return;
      
      const currentPrice = await this.getCurrentPrice(alert.site, productId);
      
      if (currentPrice <= alert.targetPrice) {
        this.showPriceDropNotification(alert, currentPrice);
        
        // Remove alert as it's been triggered
        const updatedAlerts = alerts.filter(a => a.id !== productId);
        await chrome.storage.local.set({ 'dealCompass_alerts': updatedAlerts });
        chrome.alarms.clear(`alert_${productId}`);
      }
    } catch (error) {
      console.error('Price alert check failed:', error);
    }
  }

  async getCurrentPrice(site, productId) {
    const url = new URL(`${this.baseUrl}/api/current`);
    url.searchParams.set('site', site);
    url.searchParams.set('productId', productId);
    
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    const data = await response.json();
    return data.price;
  }

  showDealNotification(deal) {
    try {
      const id = deal && deal.id ? `deal_${deal.id}` : `deal_${Date.now()}`;
      const title = deal && deal.title ? 'Deal Alert!' : 'New Deal';
      const message = deal && deal.title && typeof deal.savings !== 'undefined'
        ? `${deal.title} - Save KSh ${deal.savings}`
        : (deal && deal.title) || 'Check out this deal';

      this.createNotification(id, {
        title,
        message,
        contextMessage: deal && deal.site ? deal.site : '',
        buttons: [{ title: 'View Deal' }, { title: 'Dismiss' }]
      });
    } catch (err) {
      console.error('showDealNotification error', err);
    }
  }

  showPriceDropNotification(alert, newPrice) {
    const savings = alert.currentPrice - newPrice;
    try {
      const id = alert && alert.id ? `price_${alert.id}` : `price_${Date.now()}`;
      const title = 'Price Drop Alert!';
      const name = (alert && (alert.title || alert.name)) ? (alert.title || alert.name) : 'Product';
      const message = typeof newPrice !== 'undefined'
        ? `${name} dropped to KSh ${newPrice}`
        : `${name} price changed`;

      this.createNotification(id, {
        title,
        message,
        contextMessage: alert && alert.site ? alert.site : ''
      });
    } catch (err) {
      console.error('showPriceDropNotification error', err);
    }
  }

  async handleNotificationClick(notificationId) {
    if (notificationId.startsWith('deal_')) {
      const dealId = notificationId.split('_')[1];
      const deals = await this.getActiveDeals();
      const deal = deals.find(d => d.id === dealId);
      
      if (deal) {
        chrome.tabs.create({ url: deal.url });
      }
    } else if (notificationId.startsWith('price_')) {
      const productId = notificationId.split('_')[1];
      const alerts = await this.getProductAlerts();
      const alert = alerts.find(a => a.id === productId);
      
      if (alert) {
        chrome.tabs.create({ url: alert.url });
      }
    }
    
    chrome.notifications.clear(notificationId);
  }

  // Storage helper methods
  async getPreferences() {
    try {
      const result = await chrome.storage.sync.get('dealCompass_preferences');
      return result['dealCompass_preferences'] || {
        language: 'en',
        location: 'nairobi',
        paymentMethods: ['mpesa', 'airtel'],
        notifications: { dealAlerts: true, priceDrops: true },
        premium: false
      };
    } catch (error) {
      console.error('Failed to get preferences:', error);
      return { language: 'en', location: 'nairobi', paymentMethods: ['mpesa', 'airtel'] };
    }
  }

  async getProductAlerts() {
    try {
      const result = await chrome.storage.local.get('dealCompass_alerts');
      return result['dealCompass_alerts'] || [];
    } catch (error) {
      console.error('Failed to get alerts:', error);
      return [];
    }
  }

  async getLastDealCheck() {
    try {
      const result = await chrome.storage.local.get('dealCompass_lastCheck');
      return result['dealCompass_lastCheck'] || 0;
    } catch (error) {
      console.error('Failed to get last check:', error);
      return 0;
    }
  }

  async cacheComparison(productId, data) {
    try {
      const cacheKey = `dealCompass_cache_${productId}`;
      const cacheData = {
        ...data,
        cachedAt: Date.now(),
        expiresAt: Date.now() + (30 * 60 * 1000) // 30 minutes
      };
      
      await chrome.storage.local.set({ [cacheKey]: cacheData });
      return true;
    } catch (error) {
      console.error('Failed to cache comparison:', error);
      return false;
    }
  }

  // Log a truncated JSON payload for debugging unexpected shapes
  logTruncatedPayload(label, payload, maxLength = 1000) {
    try {
      const json = JSON.stringify(payload);
      const truncated = json.length > maxLength ? json.slice(0, maxLength) + '...[truncated]' : json;
      console.warn(`${label}: ${truncated}`);
    } catch (err) {
      console.warn(`${label}: <unserializable payload>`);
    }
  }

}

// Initialize background service
new BackgroundService();
