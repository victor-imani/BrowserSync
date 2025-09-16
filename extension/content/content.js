// Content script for product detection on e-commerce sites
// Self-contained implementation for Manifest V3 compatibility

// Site configurations inline
const SiteConfigs = {
  jumia: {
    domains: ['jumia.co.ke'],
    productPagePattern: /\/([\w-]+)\/([\w-]+)\.html/,
    selectors: {
      title: 'h1, .product-title, .product-name',
      price: '.price, [data-price], .cost',
      image: '.product-image img, .main-image img',
      description: '.product-description, .desc'
    }
  },
  kilimall: {
    domains: ['kilimall.co.ke'],
    productPagePattern: /\/product\//,
    selectors: {
      title: 'h1, .product-title, .title',
      price: '.price, .amount, [class*="price"]',
      image: '.product-img img, .main-img img',
      description: '.product-desc, .description'
    }
  },
  masoko: {
    domains: ['masoko.com'],
    productPagePattern: /\/product\//,
    selectors: {
      title: 'h1, .product-name, .title',
      price: '.price-current, .price, [data-price]',
      image: '.product-image img, .gallery img',
      description: '.product-description'
    }
  }
};

// Simple I18n helper
class I18n {
  get(key, fallback = key) {
    try {
      return chrome.i18n?.getMessage(key) || fallback;
    } catch (error) {
      return fallback;
    }
  }
}

class ProductDetector {
  constructor() {
    this.i18n = new I18n();
    this.currentSite = this.detectCurrentSite();
    this.overlay = null;
    this.init();
  }

  // Safe wrapper around chrome.runtime.sendMessage that retries on transient errors
  runtimeSendMessageSafe(message, retries = 1, delayMs = 200) {
    return new Promise((resolve) => {
      const attempt = (remaining) => {
        try {
          chrome.runtime.sendMessage(message, (res) => {
            if (chrome.runtime.lastError) {
              const errMsg = chrome.runtime.lastError.message || '';
              // Retry on transient errors that indicate a restarting background/service worker
              if (remaining > 0 && (
                errMsg.includes('Extension context invalidated') ||
                errMsg.includes('message port closed') ||
                errMsg.includes('Receiving end does not exist')
              )) {
                // wait then retry
                setTimeout(() => attempt(remaining - 1), delayMs);
                return;
              }
              console.warn('runtime.sendMessage error:', errMsg);
              resolve(null);
            } else {
              resolve(res);
            }
          });
        } catch (err) {
          if (remaining > 0) {
            setTimeout(() => attempt(remaining - 1), delayMs);
          } else {
            resolve(null);
          }
        }
      };
      attempt(retries);
    });
  }

  init() {
    if (this.currentSite) {
      this.detectProduct();
      this.setupMutationObserver();
    }
  }

  detectCurrentSite() {
    const hostname = window.location.hostname;
    
    for (const [siteName, config] of Object.entries(SiteConfigs)) {
      if (config.domains.some(domain => hostname.includes(domain))) {
        return siteName;
      }
    }
    
    return null;
  }

  async detectProduct() {
    if (!this.currentSite) return;
    
    const config = SiteConfigs[this.currentSite];
    if (!config) return;
    
    // Check if we're on a product page
    if (!this.isProductPage(config)) return;
    
    const productData = this.extractProductData(config);
    if (!productData) return;
    
    // Send product data to background script using safe wrapper
    try {
      const response = await this.runtimeSendMessageSafe({ action: 'detectProduct', data: productData }, 2);
      if (response && response.success) {
        this.showComparisonOverlay(response.data);
      }
    } catch (error) {
      console.error('Product detection failed:', error);
    }
  }

  isProductPage(config) {
    const url = window.location.pathname;
    
    // Check URL pattern
    if (config.productPagePattern && config.productPagePattern.test(url)) {
      return true;
    }
    
    // Check for product indicators
    const hasProductIndicators = document.querySelector(config.selectors.title);
    const hasPriceIndicators = document.querySelector(config.selectors.price);
    
    return hasProductIndicators && hasPriceIndicators;
  }

  extractProductData(config) {
    const title = this.getTextContent(config.selectors.title);
    const price = this.getPriceValue(config.selectors.price);
    const image = this.getImageSrc(config.selectors.image);
    
    if (!title || !price) return null;
    
    return {
      url: window.location.href,
      title: title.trim(),
      price: price,
      image: image,
      site: this.currentSite,
      timestamp: Date.now()
    };
  }

  getTextContent(selector) {
    const element = document.querySelector(selector);
    return element ? element.textContent.trim() : null;
  }

  getPriceValue(selector) {
    const element = document.querySelector(selector);
    if (!element) return null;
    
    const text = element.textContent || element.getAttribute('data-price') || '';
    const priceMatch = text.match(/[\d,]+(?:\.[\d]{2})?/);
    
    return priceMatch ? parseFloat(priceMatch[0].replace(/,/g, '')) : null;
  }

  getImageSrc(selector) {
    const img = document.querySelector(selector);
    return img && img.src ? img.src : null;
  }

  showComparisonOverlay(comparisonData) {
    if (this.overlay) {
      this.overlay.remove();
    }

    this.overlay = this.createOverlay(comparisonData);
    document.body.appendChild(this.overlay);

    // Auto-hide after 10 seconds
    setTimeout(() => {
      if (this.overlay) {
        this.overlay.style.opacity = '0.7';
      }
    }, 10000);
  }

  createOverlay(comparisonData) {
    const overlay = document.createElement('div');
    overlay.id = 'deal-compass-overlay';
    overlay.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      width: 320px;
      background: white;
      border: 2px solid #2563eb;
      border-radius: 8px;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      z-index: 10000;
      font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif;
      transition: all 0.3s ease;
    `;

    const header = document.createElement('div');
    header.style.cssText = `
      background: #2563eb;
      color: white;
      padding: 12px 16px;
      font-weight: 600;
      font-size: 14px;
      display: flex;
      justify-content: space-between;
      align-items: center;
    `;

    header.innerHTML = `
      <span>🇰🇪 Kenya Deal Compass</span>
      <button id="close-overlay" style="background:none;border:none;color:white;font-size:18px;cursor:pointer;padding:0;width:20px;height:20px;display:flex;align-items:center;justify-content:center;">×</button>
    `;

    const content = document.createElement('div');
    content.style.cssText = 'padding: 16px;';

    if (comparisonData && comparisonData.betterDeals && comparisonData.betterDeals.length > 0) {
      const bestDeal = comparisonData.betterDeals[0];
      const savings = comparisonData.currentPrice - bestDeal.price;
      
      content.innerHTML = `
        <div style="margin-bottom: 12px; padding: 8px; background: #dcfce7; border-radius: 4px;">
          <div style="font-weight: 600; color: #166534; font-size: 14px;">💰 Better Deal Found!</div>
          <div style="font-size: 12px; color: #15803d; margin-top: 4px;">Save KSh ${savings.toFixed(2)}</div>
        </div>
        <div style="font-size: 13px; margin-bottom: 8px;">
          <strong>${bestDeal.site}</strong><br>
          <span style="color: #16a34a; font-weight: 600;">KSh ${bestDeal.price}</span>
          <span style="color: #6b7280; text-decoration: line-through; margin-left: 8px;">KSh ${comparisonData.currentPrice}</span>
        </div>
        <div style="display: flex; gap: 8px; margin-top: 12px;">
          <button id="view-deal" style="flex: 1; background: #2563eb; color: white; border: none; padding: 8px 12px; border-radius: 4px; font-size: 12px; cursor: pointer;">
            View Deal
          </button>
          <button id="save-alert" style="flex: 1; background: #f3f4f6; color: #374151; border: none; padding: 8px 12px; border-radius: 4px; font-size: 12px; cursor: pointer;">
            Save Alert
          </button>
        </div>
      `;
    } else {
      content.innerHTML = `
        <div style="text-align: center; padding: 8px; color: #6b7280; font-size: 13px;">
          <div>✓ Price checked</div>
          <div style="margin-top: 4px;">No better deals found right now</div>
        </div>
        <div style="margin-top: 12px;">
          <button id="save-alert" style="width: 100%; background: #2563eb; color: white; border: none; padding: 8px 12px; border-radius: 4px; font-size: 12px; cursor: pointer;">
            Set Price Alert
          </button>
        </div>
      `;
    }

    overlay.appendChild(header);
    overlay.appendChild(content);

    // Event listeners
    const closeBtn = overlay.querySelector('#close-overlay');
    if (closeBtn) {
      closeBtn.addEventListener('click', () => {
        overlay.remove();
      });
    }

    const viewDealBtn = overlay.querySelector('#view-deal');
    if (viewDealBtn && comparisonData.betterDeals && comparisonData.betterDeals[0]) {
      viewDealBtn.addEventListener('click', () => {
        window.open(comparisonData.betterDeals[0].url, '_blank');
      });
    }

    const saveAlertBtn = overlay.querySelector('#save-alert');
    if (saveAlertBtn) {
      saveAlertBtn.addEventListener('click', () => {
        this.openPriceAlertDialog(comparisonData);
      });
    }

    return overlay;
  }

  async openPriceAlertDialog(comparisonData) {
    // Simple price alert dialog
    const targetPrice = prompt(
      `Set price alert for this product.\nCurrent price: KSh ${comparisonData.currentPrice}\n\nAlert me when price drops below (KSh):`,
      Math.floor(comparisonData.currentPrice * 0.9)
    );

    if (targetPrice && !isNaN(targetPrice) && parseFloat(targetPrice) > 0) {
      const res = await this.runtimeSendMessageSafe({
        action: 'saveProductAlert',
        productData: {
          id: comparisonData.productId || Date.now().toString(),
          name: comparisonData.title,
          price: comparisonData.currentPrice,
          targetPrice: parseFloat(targetPrice),
          site: this.currentSite,
          url: window.location.href
        }
      }, 2);

      if (res && res.success) {
        alert('Price alert saved! You will be notified when the price drops.');
      } else {
        console.error('Failed to save price alert:', res);
        alert('Failed to save price alert. Please try again.');
      }
    }
  }

  setupMutationObserver() {
    // Watch for price changes on the page
    const observer = new MutationObserver(() => {
      clearTimeout(this.detectTimeout);
      this.detectTimeout = setTimeout(() => {
        this.detectProduct();
      }, 1000);
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true,
      characterData: true
    });
  }
}

// Initialize when DOM is ready
if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', () => new ProductDetector());
} else {
  new ProductDetector();
}