// Popup interface controller for Kenya Deal Compass
import { StorageManager } from '../utils/storage.js';
import { I18n } from '../utils/i18n.js';

class PopupController {
  constructor() {
    this.storageManager = new StorageManager();
    this.i18n = new I18n();
    this.currentTab = null;
    this.comparisonData = null;
    
    this.initializeElements();
    this.setupEventListeners();
    this.loadInitialData();
  }

  initializeElements() {
    // Status elements
    this.detectionStatus = document.getElementById('detectionStatus');
    this.detectedProduct = document.getElementById('detectedProduct');
    this.connectionStatus = document.querySelector('[data-testid="status-connection"]');
    
    // State elements
    this.loadingState = document.getElementById('loadingState');
    this.noProductState = document.getElementById('noProductState');
    this.comparisonResults = document.getElementById('comparisonResults');
    this.recentDeals = document.getElementById('recentDeals');
    
    // Content containers
    this.priceCards = document.getElementById('priceCards');
    this.dealsList = document.getElementById('dealsList');
    this.newDealsCount = document.getElementById('newDealsCount');
    
    // Buttons
    this.settingsBtn = document.querySelector('[data-testid="button-settings"]');
    this.refreshBtn = document.querySelector('[data-testid="button-refresh"]');
    this.viewBestDealBtn = document.querySelector('[data-testid="button-view-best-deal"]');
    this.setAlertBtn = document.querySelector('[data-testid="button-set-alert"]');
    this.saveDealBtn = document.querySelector('[data-testid="button-save-deal"]');
    this.markReadBtn = document.querySelector('[data-testid="button-mark-read"]');
    this.notificationSettingsBtn = document.querySelector('[data-testid="button-notification-settings"]');
  }

  setupEventListeners() {
    // Settings button
    this.settingsBtn?.addEventListener('click', () => {
      chrome.runtime.openOptionsPage();
    });
    
    // Refresh button
    this.refreshBtn?.addEventListener('click', () => {
      this.refreshData();
    });
    
    // View best deal button
    this.viewBestDealBtn?.addEventListener('click', () => {
      this.viewBestDeal();
    });
    
    // Set alert button
    this.setAlertBtn?.addEventListener('click', () => {
      this.showAlertDialog();
    });
    
    // Save deal button
    this.saveDealBtn?.addEventListener('click', () => {
      this.saveDeal();
    });
    
    // Mark all read button
    this.markReadBtn?.addEventListener('click', () => {
      this.markAllDealsRead();
    });
    
    // Notification settings button
    this.notificationSettingsBtn?.addEventListener('click', () => {
      chrome.runtime.openOptionsPage();
    });
  }

  // Safe runtime.sendMessage with a single retry for transient 'message port closed' errors
  runtimeSendMessage(message, retries = 1, delayMs = 200) {
    return new Promise((resolve) => {
      const attempt = (remaining) => {
        try {
          chrome.runtime.sendMessage(message, (res) => {
            if (chrome.runtime.lastError) {
              const errMsg = chrome.runtime.lastError.message || '';
              // retry if message port closed (transient service worker lifecycle)
              if (remaining > 0 && errMsg.includes('message port closed')) {
                console.debug('runtime.sendMessage transient error, retrying...', errMsg);
                setTimeout(() => attempt(remaining - 1), delayMs);
                return;
              }
              // otherwise resolve null silently
              console.debug('runtime.sendMessage error:', errMsg);
              resolve(null);
            } else {
              resolve(res);
            }
          });
        } catch (err) {
          console.debug('runtime.sendMessage threw:', err && err.message ? err.message : err);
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

  // Safe tabs.sendMessage that returns null if no content script is available
  tabSendMessageSafe(tabId, message) {
    return new Promise((resolve) => {
      if (!tabId) return resolve(null);
      try {
        chrome.tabs.sendMessage(tabId, message, (res) => {
          if (chrome.runtime.lastError) {
            const errMsg = chrome.runtime.lastError.message || '';
            // Most common case: no content script on this page
            console.debug('tabs.sendMessage error:', errMsg);
            resolve(null);
          } else {
            resolve(res);
          }
        });
      } catch (err) {
        console.debug('tabs.sendMessage threw:', err && err.message ? err.message : err);
        resolve(null);
      }
    });
  }

  async loadInitialData() {
    try {
      this.showLoading();
      
      // Initialize internationalization
      await this.i18n.init();
      this.updateTextContent();
      
      // Get current active tab
      const tabs = await chrome.tabs.query({ active: true, currentWindow: true });
      this.currentTab = tabs[0];
      
      // Check if we're on a supported e-commerce site
      if (this.isSupportedSite(this.currentTab.url)) {
        await this.loadProductComparison();
      } else {
        this.showNoProductState();
      }
      
      // Load recent deals
      await this.loadRecentDeals();
      
    } catch (error) {
      console.error('Failed to load initial data:', error);
      this.showError('Failed to load data');
    }
  }

  updateTextContent() {
    // Update all elements with data-i18n attributes
    document.querySelectorAll('[data-i18n]').forEach(element => {
      const key = element.getAttribute('data-i18n');
      element.textContent = this.i18n.get(key);
    });
  }

  isSupportedSite(url) {
    const supportedDomains = [
      'jumia.co.ke',
      'kilimall.co.ke',
      'masoko.com'
    ];
    
    return supportedDomains.some(domain => url.includes(domain));
  }

  async loadProductComparison() {
    try {
      // Ensure we have a valid tab and supported URL before messaging the content script
      if (!this.currentTab || !this.currentTab.id || !this.currentTab.url || !this.isSupportedSite(this.currentTab.url)) {
        this.showNoProductState();
        return;
      }

      // Send message to content script to detect product (safe wrapper)
      const response = await this.tabSendMessageSafe(this.currentTab.id, { action: 'getProductData' });
      
      if (response && response.success && response.data) {
        this.showProductDetected(response.data);
        
        // Get price comparison from background (safe with retry)
        const comparisonResponse = await this.runtimeSendMessage({ action: 'comparePrices', productData: response.data }, 1);

        if (comparisonResponse && comparisonResponse.success) {
          this.comparisonData = comparisonResponse.data;
          this.showComparisonResults(comparisonResponse.data);
        } else {
          this.showNoProductState();
        }
      } else {
        this.showNoProductState();
      }
    } catch (error) {
      console.error('Failed to load product comparison:', error);
      this.showNoProductState();
    }
  }

  async loadRecentDeals() {
    try {
      const response = await this.runtimeSendMessage({ action: 'getDeals' }, 2);
      if (response && response.success && Array.isArray(response.data) && response.data.length > 0) {
        this.showRecentDeals(response.data);
      }
    } catch (error) {
      console.error('Failed to load recent deals:', error);
    }
  }

  showLoading() {
    this.hideAllStates();
    this.loadingState.classList.remove('hidden');
  }

  showNoProductState() {
    this.hideAllStates();
    this.noProductState.classList.remove('hidden');
    this.recentDeals.classList.remove('hidden');
  }

  showProductDetected(productData) {
    this.detectedProduct.textContent = productData.title;
    this.detectionStatus.classList.remove('hidden');
  }

  showComparisonResults(data) {
    this.hideAllStates();
    this.comparisonResults.classList.remove('hidden');
    this.recentDeals.classList.remove('hidden');
    
    this.renderPriceCards(data);
  }

  showRecentDeals(deals) {
    this.recentDeals.classList.remove('hidden');
    this.renderDeals(deals);
    
    // Update new deals count
    const newDeals = deals.filter(deal => deal.isNew).length;
    if (newDeals > 0) {
      this.newDealsCount.textContent = newDeals;
      this.newDealsCount.style.display = 'block';
    } else {
      this.newDealsCount.style.display = 'none';
    }
  }

  renderPriceCards(data) {
    const { currentPrice, alternatives } = data;
    
    this.priceCards.innerHTML = '';
    
    alternatives.forEach((alternative, index) => {
      const savings = currentPrice - alternative.price;
      const savingsPercent = Math.round((savings / currentPrice) * 100);
      const isBestDeal = index === 0;
      
      const card = document.createElement('div');
      card.className = `price-card ${isBestDeal ? 'best-deal' : ''}`;
      card.setAttribute('data-testid', `price-card-${alternative.site.toLowerCase()}`);
      
      card.innerHTML = `
        <div class="price-card-header">
          <div class="price-card-site">
            <div class="site-logo" style="background-color: ${this.getSiteColor(alternative.site)}"></div>
            <span class="site-name">${alternative.site}</span>
            ${isBestDeal ? '<span class="deal-tag">Best Deal</span>' : ''}
          </div>
        </div>
        
        <div class="price-card-pricing">
          <span class="price-amount">KSh ${alternative.price.toLocaleString()}</span>
          <span class="price-savings ${savings > 0 ? '' : 'negative'}">
            ${savings > 0 ? `Save KSh ${savings.toLocaleString()}` : `+KSh ${Math.abs(savings).toLocaleString()}`}
          </span>
        </div>
        
        <div class="price-card-features">
          ${alternative.features.map(feature => `
            <span class="feature ${this.getFeatureClass(feature)}">
              ${this.getFeatureIcon(feature)} ${feature}
            </span>
          `).join('')}
        </div>
      `;
      
      card.addEventListener('click', () => {
        chrome.tabs.create({ url: alternative.url });
      });
      
      this.priceCards.appendChild(card);
    });
  }

  renderDeals(deals) {
    this.dealsList.innerHTML = '';
    
    deals.slice(0, 5).forEach(deal => {
      const dealItem = document.createElement('div');
      dealItem.className = `deal-item ${deal.type.replace('_', '-')}`;
      dealItem.setAttribute('data-testid', `deal-item-${deal.id}`);
      
      dealItem.innerHTML = `
        <div class="deal-header">
          <div class="deal-type ${deal.type.replace('_', '-')}">
            ${this.getDealIcon(deal.type)}
            <span>${this.getDealTypeText(deal.type)}</span>
            ${deal.timeLeft ? `<span class="deal-time">${deal.timeLeft}</span>` : ''}
          </div>
        </div>
        
        <div class="deal-title">${deal.title}</div>
        
        <div class="deal-pricing">
          ${deal.originalPrice ? `<span>Was: KSh ${deal.originalPrice.toLocaleString()}</span>` : ''}
          <span class="price">Now: KSh ${deal.price.toLocaleString()}</span>
          ${deal.savings ? `<span style="color: var(--success)">Save: KSh ${deal.savings.toLocaleString()}</span>` : ''}
        </div>
      `;
      
      dealItem.addEventListener('click', () => {
        chrome.tabs.create({ url: deal.url });
        this.markDealAsRead(deal.id);
      });
      
      this.dealsList.appendChild(dealItem);
    });
  }

  getSiteColor(site) {
    const colors = {
      'Jumia': '#f68b1e',
      'Kilimall': '#e31c25',
      'Masoko': '#1a73e8'
    };
    return colors[site] || '#6b7280';
  }

  getFeatureClass(feature) {
    if (feature.includes('M-Pesa') || feature.includes('Free Delivery')) {
      return 'available';
    }
    if (feature.includes('Limited') || feature.includes('Stock')) {
      return 'warning';
    }
    return '';
  }

  getFeatureIcon(feature) {
    if (feature.includes('M-Pesa')) return '✓';
    if (feature.includes('Free')) return '✓';
    if (feature.includes('Limited')) return '⚠';
    if (feature.includes('Card')) return '✓';
    return '•';
  }

  getDealIcon(type) {
    const icons = {
      'flash_sale': '⚡',
      'price_drop': '📉',
      'new_deal': '⭐'
    };
    return icons[type] || '🔥';
  }

  getDealTypeText(type) {
    const texts = {
      'flash_sale': 'Flash Sale',
      'price_drop': 'Price Drop',
      'new_deal': 'New Deal'
    };
    return texts[type] || 'Deal Alert';
  }

  async viewBestDeal() {
    if (this.comparisonData && this.comparisonData.alternatives.length > 0) {
      const bestDeal = this.comparisonData.alternatives[0];
      chrome.tabs.create({ url: bestDeal.url });
    }
  }

  async showAlertDialog() {
    if (!this.comparisonData) return;
    
    // For now, set alert at 90% of current price
    const targetPrice = Math.floor(this.comparisonData.currentPrice * 0.9);
    
    try {
      await chrome.runtime.sendMessage({
        action: 'saveProductAlert',
        productData: {
          ...this.comparisonData,
          targetPrice
        }
      });
      
      this.showTemporaryMessage('Price alert saved!');
    } catch (error) {
      console.error('Failed to save alert:', error);
      this.showTemporaryMessage('Failed to save alert');
    }
  }

  async saveDeal() {
    if (!this.comparisonData) return;
    
    try {
      const savedDeals = await this.storageManager.getSavedDeals();
      savedDeals.push({
        id: Date.now().toString(),
        productData: this.comparisonData,
        savedAt: Date.now()
      });
      
      await this.storageManager.setSavedDeals(savedDeals);
      this.showTemporaryMessage('Deal saved!');
    } catch (error) {
      console.error('Failed to save deal:', error);
      this.showTemporaryMessage('Failed to save deal');
    }
  }

  async markAllDealsRead() {
    try {
      await chrome.runtime.sendMessage({
        action: 'markAllDealsRead'
      });
      
      // Update UI
      this.newDealsCount.style.display = 'none';
      this.showTemporaryMessage('All deals marked as read');
    } catch (error) {
      console.error('Failed to mark deals as read:', error);
    }
  }

  async markDealAsRead(dealId) {
    try {
      await chrome.runtime.sendMessage({
        action: 'markDealAsRead',
        dealId
      });
    } catch (error) {
      console.error('Failed to mark deal as read:', error);
    }
  }

  async refreshData() {
    this.showLoading();
    await this.loadInitialData();
  }

  showError(message) {
    this.hideAllStates();
    this.noProductState.classList.remove('hidden');
    // Could show error state instead
  }

  showTemporaryMessage(message) {
    const messageEl = document.createElement('div');
    messageEl.style.cssText = `
      position: fixed;
      top: 20px;
      left: 50%;
      transform: translateX(-50%);
      background: var(--success);
      color: var(--success-foreground);
      padding: 8px 16px;
      border-radius: var(--radius);
      font-size: 12px;
      font-weight: 500;
      z-index: 1000;
      box-shadow: 0 4px 12px rgba(0,0,0,0.1);
    `;
    messageEl.textContent = message;
    
    document.body.appendChild(messageEl);
    
    setTimeout(() => {
      messageEl.remove();
    }, 3000);
  }

  hideAllStates() {
    this.loadingState.classList.add('hidden');
    this.noProductState.classList.add('hidden');
    this.comparisonResults.classList.add('hidden');
    this.recentDeals.classList.add('hidden');
  }
}

// Initialize popup when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  new PopupController();
});
