// API client utility for Kenya Deal Compass extension
export class ApiClient {
  constructor() {
    this.baseUrl = 'http://localhost:5000'; // Development server
    this.timeout = 30000; // 30 seconds
    this.retryAttempts = 3;
    this.retryDelay = 1000; // 1 second
  }

  // Generic request method with retry logic
  async request(endpoint, options = {}) {
    const url = `${this.baseUrl}${endpoint}`;
    const requestOptions = {
      method: 'GET',
      headers: {
        'Content-Type': 'application/json',
        'User-Agent': 'Kenya Deal Compass Extension/1.0.0',
        ...options.headers
      },
      ...options
    };

    // API key not needed for development server

    let lastError;
    
    for (let attempt = 1; attempt <= this.retryAttempts; attempt++) {
      try {
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), this.timeout);
        
        requestOptions.signal = controller.signal;
        
        const response = await fetch(url, requestOptions);
        clearTimeout(timeoutId);
        
        if (!response.ok) {
          throw new Error(`HTTP ${response.status}: ${response.statusText}`);
        }
        
        const data = await response.json();
        return { success: true, data };
        
      } catch (error) {
        lastError = error;
        console.warn(`API request attempt ${attempt} failed:`, error.message);
        
        // Don't retry on certain errors
        if (error.name === 'AbortError' || 
            (error.message.includes('HTTP 4') && !error.message.includes('429'))) {
          break;
        }
        
        // Wait before retrying
        if (attempt < this.retryAttempts) {
          await this.delay(this.retryDelay * attempt);
        }
      }
    }
    
    return { 
      success: false, 
      error: lastError?.message || 'Request failed',
      details: lastError
    };
  }

  // Convenience methods
  async get(endpoint, params = {}) {
    const url = new URL(`${this.baseUrl}${endpoint}`);
    Object.keys(params).forEach(key => {
      if (params[key] !== undefined && params[key] !== null) {
        url.searchParams.append(key, params[key]);
      }
    });
    
    return this.request(url.pathname + url.search);
  }

  async post(endpoint, data = {}) {
    return this.request(endpoint, {
      method: 'POST',
      body: JSON.stringify(data)
    });
  }

  async put(endpoint, data = {}) {
    return this.request(endpoint, {
      method: 'PUT',
      body: JSON.stringify(data)
    });
  }

  async delete(endpoint) {
    return this.request(endpoint, {
      method: 'DELETE'
    });
  }

  // Product detection
  async detectProduct(productData) {
    return this.post('/api/products/detect', {
      url: productData.url,
      title: productData.title,
      price: productData.price,
      image: productData.image,
      site: productData.site,
      timestamp: Date.now()
    });
  }

  // Price comparison
  async comparePrices(productData, preferences = {}) {
    return this.post('/api/prices/compare', {
      product: productData,
      location: preferences.location || 'nairobi',
      paymentMethods: preferences.paymentMethods || ['mpesa'],
      minimumSavings: preferences.minimumSavings || 0
    });
  }

  // Get deals
  async getDeals(filters = {}) {
    return this.get('/api/deals', {
      location: filters.location,
      category: filters.category,
      limit: filters.limit || 20,
      offset: filters.offset || 0,
      language: filters.language || 'en'
    });
  }

  // Get current price for a product
  async getCurrentPrice(site, productId) {
    return this.get('/api/prices/current', {
      site,
      productId
    });
  }

  // Save product alert
  async saveProductAlert(alertData) {
    return this.post('/api/alerts', {
      productId: alertData.productId,
      productName: alertData.productName,
      currentPrice: alertData.currentPrice,
      targetPrice: alertData.targetPrice,
      site: alertData.site,
      userId: alertData.userId || 'anonymous'
    });
  }

  // Get product history
  async getProductHistory(productId, site) {
    return this.get('/api/products/history', {
      productId,
      site,
      days: 30
    });
  }

  // Search products
  async searchProducts(query, filters = {}) {
    return this.get('/api/products/search', {
      q: query,
      category: filters.category,
      minPrice: filters.minPrice,
      maxPrice: filters.maxPrice,
      location: filters.location,
      paymentMethods: filters.paymentMethods?.join(','),
      limit: filters.limit || 20
    });
  }

  // Get site health status
  async getSiteStatus() {
    return this.get('/api/status');
  }

  // Report feedback
  async submitFeedback(feedback) {
    return this.post('/api/feedback', {
      type: feedback.type,
      message: feedback.message,
      rating: feedback.rating,
      productUrl: feedback.productUrl,
      userAgent: navigator.userAgent,
      timestamp: Date.now()
    });
  }

  // Analytics (if enabled)
  async sendAnalytics(eventData) {
    return this.post('/api/analytics', {
      event: eventData.event,
      properties: eventData.properties,
      timestamp: Date.now(),
      sessionId: eventData.sessionId
    });
  }

  // Utility methods
  delay(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  // Health check
  async healthCheck() {
    try {
      const response = await this.get('/api/health');
      return response.success;
    } catch (error) {
      return false;
    }
  }

  // Check if API is available
  async isApiAvailable() {
    try {
      const response = await fetch(`${this.baseUrl}/api/ping`, {
        method: 'HEAD',
        signal: AbortSignal.timeout(5000)
      });
      return response.ok;
    } catch (error) {
      return false;
    }
  }
}

// Singleton instance for global use
export const apiClient = new ApiClient();
