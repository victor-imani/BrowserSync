// Site configuration for supported e-commerce platforms
export const SiteConfigs = {
  'jumia': {
    name: 'Jumia',
    domains: ['jumia.co.ke', 'www.jumia.co.ke'],
    baseUrl: 'https://www.jumia.co.ke',
    
    // URL patterns to identify product pages
    productPagePattern: /\/([^\/]+\/)?[^\/]+-\d+\.html$/,
    
    // CSS selectors for extracting product data
    selectors: {
      title: 'h1[data-catalog-id], .catalog-title, h1.title, .name',
      price: '.price-current, .price .price-current, [data-price], .price-box .current-price',
      originalPrice: '.price-original, .price-was, .old-price, .price-box .old-price',
      image: '.catalog-image img, .item-image img, .product-image img, .main-image img',
      availability: '.availability, .stock-status, .in-stock, .out-of-stock',
      rating: '.average-rating, .rating-value, .stars .rating',
      description: '.product-description, .description, .details',
      brand: '.brand, .manufacturer, [data-brand]',
      category: '.breadcrumb a, .navigation a, .category-link'
    },
    
    // Search functionality
    search: {
      url: 'https://www.jumia.co.ke/catalog/',
      queryParam: 'q',
      resultSelector: '.product-item, .sku, .product',
      resultTitle: '.name, .title, h3',
      resultPrice: '.price, .current-price',
      resultImage: 'img',
      resultLink: 'a'
    },
    
    // Payment methods supported
    paymentMethods: ['mpesa', 'airtel', 'card', 'bank'],
    
    // Delivery locations
    deliveryLocations: [
      'nairobi', 'mombasa', 'kisumu', 'nakuru', 'eldoret', 
      'thika', 'machakos', 'meru', 'nyeri', 'garissa'
    ],
    
    // Features for this site
    features: {
      freeDelivery: true,
      returnPolicy: '7 days',
      warranty: true,
      installments: true
    },
    
    // Categories mapping
    categories: {
      'electronics': 'Electronics',
      'phones': 'Phones & Tablets',
      'computers': 'Computing',
      'fashion': 'Fashion',
      'home': 'Home & Office',
      'beauty': 'Health & Beauty',
      'sports': 'Sporting Goods',
      'baby': 'Baby Products',
      'automotive': 'Automobile'
    }
  },
  
  'kilimall': {
    name: 'Kilimall',
    domains: ['kilimall.co.ke', 'www.kilimall.co.ke'],
    baseUrl: 'https://www.kilimall.co.ke',
    
    productPagePattern: /\/item\/\d+/,
    
    selectors: {
      title: '.product-title, h1.title, .item-title, .product-name',
      price: '.current-price, .price-current, .price, .selling-price',
      originalPrice: '.original-price, .price-was, .market-price',
      image: '.product-image img, .item-image img, .main-image img',
      availability: '.stock-info, .availability, .stock-status',
      rating: '.rating-score, .rating, .star-rating',
      description: '.product-desc, .description, .product-details',
      brand: '.brand-name, .brand, [data-brand]',
      category: '.breadcrumb-item, .category-path a'
    },
    
    search: {
      url: 'https://www.kilimall.co.ke/search',
      queryParam: 'keyword',
      resultSelector: '.item, .product-item, .goods-item',
      resultTitle: '.title, .name, .goods-title',
      resultPrice: '.price, .selling-price',
      resultImage: '.image img, .goods-img img',
      resultLink: 'a'
    },
    
    paymentMethods: ['mpesa', 'airtel', 'card', 'cod'],
    
    deliveryLocations: [
      'nairobi', 'mombasa', 'kisumu', 'nakuru', 'eldoret', 
      'thika', 'machakos', 'meru', 'nyeri'
    ],
    
    features: {
      freeDelivery: false,
      returnPolicy: '15 days',
      warranty: true,
      installments: false,
      cod: true
    },
    
    categories: {
      'electronics': 'Electronics',
      'phones': 'Mobile Phones',
      'computers': 'Computers',
      'fashion': 'Fashion',
      'home': 'Home & Garden',
      'beauty': 'Beauty & Personal Care',
      'sports': 'Sports & Entertainment',
      'tools': 'Tools & Hardware'
    }
  },
  
  'masoko': {
    name: 'Masoko',
    domains: ['masoko.com', 'www.masoko.com'],
    baseUrl: 'https://www.masoko.com',
    
    productPagePattern: /\/product\/[^\/]+/,
    
    selectors: {
      title: '.product-name, h1, .item-title, .product-title',
      price: '.current-price, .price, .product-price, .selling-price',
      originalPrice: '.was-price, .original-price, .old-price',
      image: '.product-image img, .main-image img, .hero-image img',
      availability: '.stock-status, .availability, .in-stock',
      rating: '.rating-value, .stars, .product-rating',
      description: '.product-description, .details, .about-product',
      brand: '.brand-name, .brand, .manufacturer',
      category: '.breadcrumb a, .category-nav a'
    },
    
    search: {
      url: 'https://www.masoko.com/search',
      queryParam: 'q',
      resultSelector: '.product-card, .product-item, .search-result',
      resultTitle: '.product-name, .title, h3',
      resultPrice: '.price, .current-price',
      resultImage: '.product-image img',
      resultLink: 'a'
    },
    
    paymentMethods: ['mpesa', 'card', 'bank'],
    
    deliveryLocations: [
      'nairobi', 'mombasa', 'kisumu', 'nakuru'
    ],
    
    features: {
      freeDelivery: true,
      returnPolicy: '30 days',
      warranty: true,
      installments: false
    },
    
    categories: {
      'electronics': 'Electronics',
      'phones': 'Mobile Devices',
      'computers': 'Computing',
      'appliances': 'Home Appliances',
      'fashion': 'Fashion & Style',
      'beauty': 'Beauty & Health'
    }
  }
};

// Helper functions for site detection and data extraction
export class SiteDetector {
  static detectSite(url) {
    try {
      const hostname = new URL(url).hostname.toLowerCase();
      
      for (const [siteKey, config] of Object.entries(SiteConfigs)) {
        if (config.domains.some(domain => hostname.includes(domain))) {
          return siteKey;
        }
      }
      
      return null;
    } catch (error) {
      console.error('Error detecting site:', error);
      return null;
    }
  }
  
  static getSiteConfig(siteKey) {
    return SiteConfigs[siteKey] || null;
  }
  
  static isProductPage(url, siteKey) {
    const config = SiteConfigs[siteKey];
    if (!config) return false;
    
    try {
      const urlObj = new URL(url);
      return config.productPagePattern.test(urlObj.pathname);
    } catch (error) {
      return false;
    }
  }
  
  static buildSearchUrl(siteKey, query, options = {}) {
    const config = SiteConfigs[siteKey];
    if (!config || !config.search) return null;
    
    try {
      const url = new URL(config.search.url);
      url.searchParams.set(config.search.queryParam, query);
      
      // Add additional search parameters if needed
      if (options.category && config.categories[options.category]) {
        url.searchParams.set('category', options.category);
      }
      
      if (options.minPrice) {
        url.searchParams.set('min_price', options.minPrice);
      }
      
      if (options.maxPrice) {
        url.searchParams.set('max_price', options.maxPrice);
      }
      
      return url.toString();
    } catch (error) {
      console.error('Error building search URL:', error);
      return null;
    }
  }
  
  static extractProductId(url, siteKey) {
    const config = SiteConfigs[siteKey];
    if (!config) return null;
    
    try {
      const urlObj = new URL(url);
      const pathname = urlObj.pathname;
      
      // Site-specific ID extraction
      switch (siteKey) {
        case 'jumia':
          // Jumia URLs typically end with product-name-ID.html
          const jumiaMatch = pathname.match(/-(\d+)\.html$/);
          return jumiaMatch ? jumiaMatch[1] : null;
          
        case 'kilimall':
          // Kilimall URLs typically have /item/ID
          const kilimallMatch = pathname.match(/\/item\/(\d+)/);
          return kilimallMatch ? kilimallMatch[1] : null;
          
        case 'masoko':
          // Masoko URLs typically have /product/slug-ID or just the slug
          const masokoMatch = pathname.match(/\/product\/(.+)/);
          return masokoMatch ? masokoMatch[1] : null;
          
        default:
          // Generic fallback - look for any numeric ID in path
          const genericMatch = pathname.match(/(\d+)/);
          return genericMatch ? genericMatch[1] : null;
      }
    } catch (error) {
      console.error('Error extracting product ID:', error);
      return null;
    }
  }
  
  static normalizePrice(priceText) {
    if (!priceText) return 0;
    
    // Remove currency symbols, whitespace, and extract numeric value
    const cleanText = priceText
      .replace(/[^\d,.-]/g, '') // Keep only digits, commas, dots, and hyphens
      .replace(/,/g, '') // Remove commas
      .trim();
    
    const numericValue = parseFloat(cleanText);
    return isNaN(numericValue) ? 0 : Math.floor(numericValue);
  }
  
  static normalizeTitle(title) {
    if (!title) return '';
    
    return title
      .trim()
      .replace(/\s+/g, ' ') // Normalize whitespace
      .replace(/[^\w\s-]/g, ' ') // Remove special characters except hyphens
      .trim();
  }
  
  static extractBrand(title, siteKey) {
    const commonBrands = [
      'Samsung', 'Apple', 'Huawei', 'Techno', 'Infinix', 'Nokia',
      'Xiaomi', 'Oppo', 'Vivo', 'OnePlus', 'Sony', 'LG',
      'HP', 'Dell', 'Lenovo', 'Acer', 'Asus', 'MacBook',
      'iPhone', 'iPad', 'Galaxy', 'Redmi', 'Realme'
    ];
    
    const titleLower = title.toLowerCase();
    
    for (const brand of commonBrands) {
      if (titleLower.includes(brand.toLowerCase())) {
        return brand;
      }
    }
    
    return null;
  }
  
  static extractCategory(url, title, siteKey) {
    const config = SiteConfigs[siteKey];
    if (!config) return null;
    
    try {
      const urlObj = new URL(url);
      const pathname = urlObj.pathname.toLowerCase();
      
      // Check URL path for category indicators
      for (const [key, category] of Object.entries(config.categories)) {
        if (pathname.includes(key) || title.toLowerCase().includes(key)) {
          return category;
        }
      }
      
      // Fallback category detection based on common keywords
      const titleLower = title.toLowerCase();
      if (titleLower.includes('phone') || titleLower.includes('mobile')) {
        return 'Phones & Tablets';
      } else if (titleLower.includes('laptop') || titleLower.includes('computer')) {
        return 'Computing';
      } else if (titleLower.includes('tv') || titleLower.includes('television')) {
        return 'Electronics';
      }
      
      return null;
    } catch (error) {
      console.error('Error extracting category:', error);
      return null;
    }
  }
}
