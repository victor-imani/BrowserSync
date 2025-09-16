// Web scraping service for Kenya Deal Compass
import fetch from 'node-fetch';
import * as cheerio from 'cheerio';

export class ScraperService {
  constructor() {
    this.timeout = 15000; // 15 seconds
    this.retryAttempts = 2;
    this.rateLimitDelay = 1000; // 1 second between requests
    this.lastRequestTime = new Map(); // Track last request time per domain
    
    // Site configurations
    this.siteConfigs = {
      'jumia.co.ke': {
        name: 'Jumia',
        selectors: {
          title: 'h1[data-catalog-id], .catalog-title, h1.title',
          price: '.price-current, .price .price-current, [data-price]',
          image: '.catalog-image img, .item-image img',
          originalPrice: '.price-original, .price-was',
          availability: '.availability, .stock-status',
          rating: '.average-rating, .rating-value'
        },
        paymentMethods: ['mpesa', 'airtel', 'card'],
        deliveryLocations: ['nairobi', 'mombasa', 'kisumu', 'nakuru', 'eldoret']
      },
      'kilimall.co.ke': {
        name: 'Kilimall',
        selectors: {
          title: '.product-title, h1.title, .item-title',
          price: '.current-price, .price-current, .price',
          image: '.product-image img, .item-image img',
          originalPrice: '.original-price, .price-was',
          availability: '.stock-info, .availability',
          rating: '.rating-score, .rating'
        },
        paymentMethods: ['mpesa', 'airtel', 'card', 'cod'],
        deliveryLocations: ['nairobi', 'mombasa', 'kisumu', 'nakuru', 'eldoret', 'thika']
      },
      'masoko.com': {
        name: 'Masoko',
        selectors: {
          title: '.product-name, h1, .item-title',
          price: '.current-price, .price, .product-price',
          image: '.product-image img, .main-image img',
          originalPrice: '.was-price, .original-price',
          availability: '.stock-status, .availability',
          rating: '.rating-value, .stars'
        },
        paymentMethods: ['mpesa', 'card', 'bank'],
        deliveryLocations: ['nairobi', 'mombasa', 'kisumu']
      }
    };
  }

  // Extract product data from a URL
  async extractProductData(url, siteName) {
    try {
  const hostname = new URL(url).hostname;
  // Normalize common subdomains (e.g. www.kilimall.co.ke -> kilimall.co.ke)
  const domain = hostname.replace(/^www\./i, '');
  const config = this.siteConfigs[domain];
      
      if (!config) {
        throw new Error(`Unsupported site: ${domain}`);
      }

      await this.respectRateLimit(domain);
      const html = await this.fetchPage(url);
      const $ = cheerio.load(html);
      
      // Extract basic product information
      const title = this.extractText($, config.selectors.title);
      const priceText = this.extractText($, config.selectors.price);
      const price = this.parsePrice(priceText);
      const image = this.extractAttribute($, config.selectors.image, 'src');
      const originalPriceText = this.extractText($, config.selectors.originalPrice);
      const originalPrice = originalPriceText ? this.parsePrice(originalPriceText) : null;
      
      // Generate product ID from URL
      const productId = this.generateProductId(url);
      
      // Extract additional metadata
      const category = this.extractCategory(url, $);
      const brand = this.extractBrand(title, $);
      const availability = this.extractText($, config.selectors.availability);
      
      return {
        id: productId,
        title: title?.trim(),
        price,
        originalPrice,
        image: image ? new URL(image, url).href : null,
        url,
        site: config.name,
        domain,
        category,
        brand,
        availability,
        paymentMethods: config.paymentMethods,
        delivery: {
          locations: config.deliveryLocations,
          free: originalPrice && price < originalPrice
        },
        extractedAt: Date.now()
      };
      
    } catch (error) {
      console.error(`Failed to extract product data from ${url}:`, error);
      return null;
    }
  }

  // Find alternative products across platforms
  async findAlternatives(product, options = {}) {
    const { location, paymentMethods, minimumSavings } = options;
    const alternatives = [];
    
    // Search term based on product title
    const searchQuery = this.generateSearchQuery(product.title);
    
    for (const [domain, config] of Object.entries(this.siteConfigs)) {
      // Skip the original site
      if (product.domain === domain) continue;
      
      try {
        const results = await this.searchSite(domain, searchQuery, {
          location,
          paymentMethods,
          maxResults: 3
        });
        
        // Filter and rank results
        const relevantResults = results
          .filter(result => this.isRelevantMatch(product, result))
          .filter(result => !minimumSavings || (product.price - result.price) >= minimumSavings)
          .slice(0, 2); // Top 2 results per site
        
        alternatives.push(...relevantResults);
        
      } catch (error) {
        console.error(`Failed to search ${domain}:`, error);
        // Continue with other sites
      }
    }
    
    return alternatives;
  }

  // Search for products on a specific site
  async searchSite(domain, query, options = {}) {
    const config = this.siteConfigs[domain];
    if (!config) return [];
    
    try {
      await this.respectRateLimit(domain);
      
      // Construct search URL (this would need to be implemented per site)
      const searchUrl = this.buildSearchUrl(domain, query, options);
      const html = await this.fetchPage(searchUrl);
      const $ = cheerio.load(html);
      
      return this.parseSearchResults($, config, domain);
      
    } catch (error) {
      console.error(`Search failed for ${domain}:`, error);
      return [];
    }
  }

  // Get current price for a product
  async getCurrentPrice(site, productId) {
    try {
      // In a real implementation, you'd need to reconstruct the URL
      // from the productId and site, then scrape the current price
      const url = this.reconstructProductUrl(site, productId);
      const productData = await this.extractProductData(url, site);
      
      return productData?.price || null;
    } catch (error) {
      console.error(`Failed to get current price for ${productId} on ${site}:`, error);
      return null;
    }
  }

  // Get active deals across platforms
  async getActiveDeals(filters = {}) {
    const { location = 'nairobi', category, type, minSavings, limit = 20 } = filters;
    
    // For development, return sample deals
    const sampleDeals = [
      {
        id: 'deal_001',
        title: 'Samsung Galaxy A54 5G',
        originalPrice: 45000,
        currentPrice: 38000,
        savings: 7000,
        discount: 15.56,
        site: 'Jumia',
        category: 'Electronics',
        image: 'https://ke.jumia.is/unsafe/fit-in/680x680/filters:fill(white)/product/12/345678/1.jpg',
        url: 'https://www.jumia.co.ke/samsung-galaxy-a54-5g/',
        type: 'price_drop',
        timestamp: Date.now() - 3600000, // 1 hour ago
        location: 'nairobi',
        paymentMethods: ['mpesa', 'airtel', 'card'],
        deliveryInfo: { available: true, timeframe: '2-3 days' }
      },
      {
        id: 'deal_002',
        title: 'HP Laptop 15-dw3000',
        originalPrice: 65000,
        currentPrice: 52000,
        savings: 13000,
        discount: 20,
        site: 'Kilimall',
        category: 'Computers',
        image: 'https://img.kilimall.co.ke/kenya/shop/store/goods/7890/2023/01/laptop_400x400.jpg',
        url: 'https://www.kilimall.co.ke/hp-laptop-15-dw3000',
        type: 'flash_sale',
        timestamp: Date.now() - 1800000, // 30 minutes ago
        location: 'nairobi',
        paymentMethods: ['mpesa', 'airtel', 'card', 'cod'],
        deliveryInfo: { available: true, timeframe: '1-2 days' }
      },
      {
        id: 'deal_003',
        title: 'Nike Air Max 270 Sneakers',
        originalPrice: 18000,
        currentPrice: 14500,
        savings: 3500,
        discount: 19.44,
        site: 'Masoko',
        category: 'Fashion',
        image: 'https://masoko.com/images/nike-air-max-270.jpg',
        url: 'https://www.masoko.com/nike-air-max-270-sneakers',
        type: 'new_deal',
        timestamp: Date.now() - 7200000, // 2 hours ago
        location: 'nairobi',
        paymentMethods: ['mpesa', 'card'],
        deliveryInfo: { available: true, timeframe: '3-5 days' }
      },
      {
        id: 'deal_004',
        title: 'LG 43" 4K Smart TV',
        originalPrice: 55000,
        currentPrice: 42000,
        savings: 13000,
        discount: 23.64,
        site: 'Jumia',
        category: 'Electronics',
        image: 'https://ke.jumia.is/unsafe/fit-in/680x680/filters:fill(white)/product/98/765432/1.jpg',
        url: 'https://www.jumia.co.ke/lg-43-4k-smart-tv/',
        type: 'flash_sale',
        timestamp: Date.now() - 5400000, // 1.5 hours ago
        location: 'nairobi',
        paymentMethods: ['mpesa', 'airtel', 'card'],
        deliveryInfo: { available: true, timeframe: '2-4 days' }
      },
      {
        id: 'deal_005',
        title: 'iPhone 13 128GB',
        originalPrice: 95000,
        currentPrice: 82000,
        savings: 13000,
        discount: 13.68,
        site: 'Kilimall',
        category: 'Electronics',
        image: 'https://img.kilimall.co.ke/kenya/shop/store/goods/5432/2023/03/iphone13_400x400.jpg',
        url: 'https://www.kilimall.co.ke/iphone-13-128gb',
        type: 'price_drop',
        timestamp: Date.now() - 900000, // 15 minutes ago
        location: 'nairobi',
        paymentMethods: ['mpesa', 'airtel', 'card'],
        deliveryInfo: { available: true, timeframe: '1-2 days' }
      }
    ];
    
    // Apply filters and return sorted deals
    return sampleDeals
      .filter(deal => !minSavings || deal.savings >= minSavings)
      .filter(deal => !type || deal.type === type)
      .filter(deal => !category || deal.category.toLowerCase() === category.toLowerCase())
      .sort((a, b) => (b.savings || 0) - (a.savings || 0))
      .slice(0, parseInt(limit) || 20);
  }

  // Get trending deals
  async getTrendingDeals(options = {}) {
    // This would typically involve analyzing click-through rates,
    // social media mentions, etc. For now, return high-savings deals
    const deals = await this.getActiveDeals({
      ...options,
      minSavings: 1000,
      limit: options.limit || 10
    });
    
    return deals.map(deal => ({
      ...deal,
      trending: true,
      trendingScore: this.calculateTrendingScore(deal)
    }));
  }

  // Get deals by category
  async getDealsByCategory(category, options = {}) {
    return this.getActiveDeals({
      ...options,
      category
    });
  }

  // Get deal by ID
  async getDealById(dealId, language = 'en') {
    // In a real implementation, you'd have a database of deals
    // For now, we'll try to fetch fresh data
    try {
      const [site, productId] = dealId.split('_');
      const url = this.reconstructProductUrl(site, productId);
      const productData = await this.extractProductData(url, site);
      
      if (productData) {
        return {
          id: dealId,
          ...productData,
          type: 'new_deal',
          isActive: true
        };
      }
      
      return null;
    } catch (error) {
      console.error(`Failed to get deal ${dealId}:`, error);
      return null;
    }
  }

  // Get price history for a product
  async getPriceHistory(productId, site, days = 30) {
    // This would require a database to store historical prices
    // For now, return empty array as this feature requires data persistence
    return [];
  }

  // Search products across all platforms
  async searchProducts(params) {
    const { query, category, minPrice, maxPrice, location, paymentMethods, limit } = params;
    const results = [];
    
    for (const [domain, config] of Object.entries(this.siteConfigs)) {
      try {
        const siteResults = await this.searchSite(domain, query, {
          category,
          minPrice,
          maxPrice,
          location,
          paymentMethods,
          maxResults: Math.ceil(limit / Object.keys(this.siteConfigs).length)
        });
        
        results.push(...siteResults);
      } catch (error) {
        console.error(`Search failed for ${domain}:`, error);
      }
    }
    
    return results
      .filter(result => !minPrice || result.price >= minPrice)
      .filter(result => !maxPrice || result.price <= maxPrice)
      .sort((a, b) => a.price - b.price)
      .slice(0, limit);
  }

  // Get deal statistics
  async getDealStats(options = {}) {
    const { location, days } = options;
    
    // This would typically query a database
    // For now, return basic stats from current scraping
    const deals = await this.getActiveDeals({ location, limit: 100 });
    
    return {
      totalDeals: deals.length,
      averageSavings: deals.reduce((sum, deal) => sum + (deal.savings || 0), 0) / deals.length,
      topCategories: this.getTopCategories(deals),
      totalSavingsAvailable: deals.reduce((sum, deal) => sum + (deal.savings || 0), 0),
      dealsByType: this.groupDealsByType(deals),
      lastUpdated: Date.now()
    };
  }

  // Helper methods
  async respectRateLimit(domain) {
    const lastRequest = this.lastRequestTime.get(domain) || 0;
    const timeSinceLastRequest = Date.now() - lastRequest;
    
    if (timeSinceLastRequest < this.rateLimitDelay) {
      const delay = this.rateLimitDelay - timeSinceLastRequest;
      await new Promise(resolve => setTimeout(resolve, delay));
    }
    
    this.lastRequestTime.set(domain, Date.now());
  }

  async fetchPage(url) {
    const response = await fetch(url, {
      timeout: this.timeout,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36',
        'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
        'Accept-Language': 'en-US,en;q=0.5',
        'Accept-Encoding': 'gzip, deflate',
        'Cache-Control': 'no-cache'
      }
    });
    
    if (!response.ok) {
      throw new Error(`HTTP ${response.status}: ${response.statusText}`);
    }
    
    return await response.text();
  }

  extractText($, selector) {
    const element = $(selector).first();
    return element.length ? element.text().trim() : null;
  }

  extractAttribute($, selector, attribute) {
    const element = $(selector).first();
    return element.length ? element.attr(attribute) : null;
  }

  parsePrice(priceText) {
    if (!priceText) return 0;
    
    // Remove currency symbols and extract numeric value
    const numericValue = priceText.replace(/[^\d,]/g, '').replace(/,/g, '');
    return parseInt(numericValue) || 0;
  }

  generateProductId(url) {
    // Extract product identifier from URL
    const urlObj = new URL(url);
    const pathParts = urlObj.pathname.split('/');
    
    // Look for numeric ID in path or use hash of URL
    for (const part of pathParts.reverse()) {
      if (/^\d+$/.test(part)) {
        return part;
      }
    }
    
    // Fallback to hash of URL
    return Buffer.from(url).toString('base64').substr(0, 16);
  }

  generateSearchQuery(title) {
    // Extract meaningful search terms from product title
    return title
      .replace(/[^\w\s]/g, ' ')
      .split(/\s+/)
      .filter(word => word.length > 2)
      .slice(0, 5)
      .join(' ');
  }

  buildSearchUrl(domain, query, options = {}) {
    const baseUrls = {
      'jumia.co.ke': `https://www.jumia.co.ke/catalog/?q=${encodeURIComponent(query)}`,
      'kilimall.co.ke': `https://www.kilimall.co.ke/search?keyword=${encodeURIComponent(query)}`,
      'masoko.com': `https://www.masoko.com/search?q=${encodeURIComponent(query)}`
    };
    
    return baseUrls[domain] || null;
  }

  parseSearchResults($, config, domain) {
    const results = [];
    
    // This would need to be implemented per site based on their search result structure
    // For now, return empty array as each site has different markup
    
    return results;
  }

  reconstructProductUrl(site, productId) {
    // This would reconstruct URLs based on site patterns
    // Each site has different URL structures
    const baseUrls = {
      'Jumia': `https://www.jumia.co.ke/product/${productId}`,
      'Kilimall': `https://www.kilimall.co.ke/item/${productId}`,
      'Masoko': `https://www.masoko.com/product/${productId}`
    };
    
    return baseUrls[site] || null;
  }

  async scrapeSiteDeals(domain, config, filters) {
    // This would scrape each site's deals/promotions page
    // Implementation would vary per site
    return [];
  }

  isRelevantMatch(originalProduct, candidate) {
    // Simple relevance scoring based on title similarity
    const originalWords = originalProduct.title.toLowerCase().split(/\s+/);
    const candidateWords = candidate.title.toLowerCase().split(/\s+/);
    
    const commonWords = originalWords.filter(word => 
      candidateWords.some(cWord => cWord.includes(word) || word.includes(cWord))
    );
    
    return commonWords.length >= Math.min(2, originalWords.length * 0.3);
  }

  extractCategory(url, $) {
    // Extract category from URL breadcrumbs or page structure
    return null; // Placeholder
  }

  extractBrand(title, $) {
    // Extract brand from title or page structure
    const commonBrands = ['Samsung', 'Apple', 'Huawei', 'Techno', 'Infinix', 'Nokia'];
    for (const brand of commonBrands) {
      if (title.toLowerCase().includes(brand.toLowerCase())) {
        return brand;
      }
    }
    return null;
  }

  calculateTrendingScore(deal) {
    // Simple trending score based on savings percentage and recency
    const savingsPercent = deal.originalPrice ? 
      ((deal.originalPrice - deal.price) / deal.originalPrice) * 100 : 0;
    const recencyScore = Math.max(0, 100 - (Date.now() - deal.timestamp) / (1000 * 60 * 60)); // Decay over hours
    
    return (savingsPercent * 0.7) + (recencyScore * 0.3);
  }

  getTopCategories(deals) {
    const categoryCount = {};
    deals.forEach(deal => {
      if (deal.category) {
        categoryCount[deal.category] = (categoryCount[deal.category] || 0) + 1;
      }
    });
    
    return Object.entries(categoryCount)
      .sort(([,a], [,b]) => b - a)
      .slice(0, 5)
      .map(([category, count]) => ({ category, count }));
  }

  groupDealsByType(deals) {
    const typeCount = {};
    deals.forEach(deal => {
      typeCount[deal.type] = (typeCount[deal.type] || 0) + 1;
    });
    
    return typeCount;
  }
}
