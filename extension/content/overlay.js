// Enhanced overlay functionality for price comparison display

class PriceComparisonOverlay {
  constructor() {
    this.activeOverlay = null;
    this.animationDuration = 300;
  }

  show(comparisonData) {
    this.hide(); // Remove any existing overlay
    
    const overlay = this.createOverlay(comparisonData);
    document.body.appendChild(overlay);
    
    // Animate in
    requestAnimationFrame(() => {
      overlay.style.transform = 'translate(0, 0)';
      overlay.style.opacity = '1';
    });
    
    this.activeOverlay = overlay;
    this.setupDismissHandlers();
  }

  createOverlay(data) {
    const overlay = document.createElement('div');
    overlay.className = 'deal-compass-overlay-container';
    overlay.innerHTML = this.getOverlayTemplate(data);
    
    // Initial position (off-screen)
    overlay.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      width: 360px;
      max-width: calc(100vw - 40px);
      z-index: 2147483647;
      transform: translate(100%, 0);
      opacity: 0;
      transition: all ${this.animationDuration}ms cubic-bezier(0.4, 0, 0.2, 1);
    `;
    
    return overlay;
  }

  getOverlayTemplate(data) {
    const bestDeal = data.alternatives[0];
    const currentPrice = data.currentPrice;
    const savings = currentPrice - bestDeal.price;
    const savingsPercent = Math.round((savings / currentPrice) * 100);
    
    return `
      <div class="deal-compass-overlay-card">
        <!-- Header -->
        <div class="deal-compass-overlay-header">
          <div class="deal-compass-overlay-brand">
            <div class="deal-compass-logo-container">
              <svg class="deal-compass-logo-icon" viewBox="0 0 24 24" fill="none">
                <path d="M12 2L2 7V17L12 22L22 17V7L12 2Z" stroke="currentColor" stroke-width="2"/>
                <path d="M12 8L8 10V14L12 16L16 14V10L12 8Z" stroke="currentColor" stroke-width="2"/>
              </svg>
            </div>
            <div class="deal-compass-brand-text">
              <div class="deal-compass-brand-name">Deal Compass</div>
              <div class="deal-compass-brand-subtitle">Price Comparison</div>
            </div>
          </div>
          <button class="deal-compass-overlay-close" data-testid="button-close-overlay" aria-label="Close">
            <svg viewBox="0 0 24 24" fill="none">
              <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" stroke-width="2"/>
            </svg>
          </button>
        </div>

        <!-- Status Alert -->
        <div class="deal-compass-status-alert ${savings > 0 ? 'deal-compass-success' : 'deal-compass-info'}">
          <div class="deal-compass-status-icon">
            ${savings > 0 ? `
              <svg viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/>
                <path d="M9 12L11 14L15 10" stroke="currentColor" stroke-width="2"/>
              </svg>
            ` : `
              <svg viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/>
                <path d="M12 6V12M12 16H12.01" stroke="currentColor" stroke-width="2"/>
              </svg>
            `}
          </div>
          <div class="deal-compass-status-content">
            <div class="deal-compass-status-title">
              ${savings > 0 ? 'Better Deal Found!' : 'Prices Checked'}
            </div>
            <div class="deal-compass-status-message">
              ${savings > 0 
                ? `Save KSh ${savings.toLocaleString()} (${savingsPercent}%) at ${bestDeal.site}`
                : 'Current price is competitive'
              }
            </div>
          </div>
        </div>

        <!-- Price Comparison -->
        <div class="deal-compass-comparison-section">
          <div class="deal-compass-comparison-header">
            <svg class="deal-compass-chart-icon" viewBox="0 0 24 24" fill="none">
              <path d="M3 3V21H21M9 9L13 5L17 9L21 3" stroke="currentColor" stroke-width="2"/>
            </svg>
            <span>Price Comparison</span>
          </div>
          
          <div class="deal-compass-price-grid">
            <div class="deal-compass-price-row">
              <span class="deal-compass-price-label">Current Site:</span>
              <span class="deal-compass-price-value">KSh ${currentPrice.toLocaleString()}</span>
            </div>
            <div class="deal-compass-price-row">
              <span class="deal-compass-price-label">Best Price:</span>
              <span class="deal-compass-price-value deal-compass-best-price">KSh ${bestDeal.price.toLocaleString()}</span>
            </div>
            ${savings > 0 ? `
              <div class="deal-compass-price-row deal-compass-savings-row">
                <span class="deal-compass-price-label">Your Savings:</span>
                <span class="deal-compass-savings-value">KSh ${savings.toLocaleString()}</span>
              </div>
            ` : ''}
          </div>

          <!-- Payment & Delivery Info -->
          <div class="deal-compass-deal-features">
            ${bestDeal.features.map(feature => `
              <div class="deal-compass-feature">
                <svg class="deal-compass-feature-icon" viewBox="0 0 24 24" fill="none">
                  <circle cx="12" cy="12" r="10" stroke="currentColor" stroke-width="2"/>
                  <path d="M9 12L11 14L15 10" stroke="currentColor" stroke-width="2"/>
                </svg>
                <span>${feature}</span>
              </div>
            `).join('')}
          </div>
        </div>

        <!-- Action Buttons -->
        <div class="deal-compass-actions">
          <button class="deal-compass-btn deal-compass-btn-primary" data-testid="button-view-deal">
            <svg class="deal-compass-btn-icon" viewBox="0 0 24 24" fill="none">
              <path d="M18 13V19C18 20.1046 17.1046 21 16 21H5C3.89543 21 3 20.1046 3 19V8C3 6.89543 3.89543 6 5 6H11M15 3H21V9M10 14L21 3" stroke="currentColor" stroke-width="2"/>
            </svg>
            View Best Deal
          </button>
          <div class="deal-compass-secondary-actions">
            <button class="deal-compass-btn deal-compass-btn-secondary" data-testid="button-set-alert">
              <svg class="deal-compass-btn-icon" viewBox="0 0 24 24" fill="none">
                <path d="M18 8C18 6.17157 16.8284 5 15 5H9C7.17157 5 6 6.17157 6 8V21L12 18L18 21V8Z" stroke="currentColor" stroke-width="2"/>
              </svg>
              Set Alert
            </button>
            <button class="deal-compass-btn deal-compass-btn-secondary" data-testid="button-save-deal">
              <svg class="deal-compass-btn-icon" viewBox="0 0 24 24" fill="none">
                <path d="M20.84 4.61C20.3292 4.099 19.7228 3.69364 19.0554 3.41708C18.3879 3.14052 17.6725 2.99817 16.95 2.99817C16.2275 2.99817 15.5121 3.14052 14.8446 3.41708C14.1772 3.69364 13.5708 4.099 13.06 4.61L12 5.67L10.94 4.61C9.9083 3.5783 8.50903 2.9987 7.05 2.9987C5.59096 2.9987 4.19169 3.5783 3.16 4.61C2.1283 5.6417 1.5487 7.04097 1.5487 8.5C1.5487 9.95903 2.1283 11.3583 3.16 12.39L12 21.23L20.84 12.39C21.351 11.8792 21.7563 11.2728 22.0329 10.6053C22.3095 9.93789 22.4518 9.22248 22.4518 8.5C22.4518 7.77752 22.3095 7.0621 22.0329 6.39467C21.7563 5.72723 21.351 5.12087 20.84 4.61V4.61Z" stroke="currentColor" stroke-width="2"/>
              </svg>
              Save Deal
            </button>
          </div>
        </div>
      </div>
    `;
  }

  setupDismissHandlers() {
    if (!this.activeOverlay) return;
    
    // Close button
    const closeBtn = this.activeOverlay.querySelector('[data-testid="button-close-overlay"]');
    closeBtn?.addEventListener('click', () => this.hide());
    
    // Click outside to dismiss
    const handleOutsideClick = (e) => {
      if (this.activeOverlay && !this.activeOverlay.contains(e.target)) {
        this.hide();
      }
    };
    
    // Add slight delay to prevent immediate dismissal
    setTimeout(() => {
      document.addEventListener('click', handleOutsideClick, { once: true });
    }, 100);
    
    // Auto-dismiss after 30 seconds
    setTimeout(() => {
      if (this.activeOverlay) {
        this.hide();
      }
    }, 30000);
  }

  hide() {
    if (!this.activeOverlay) return;
    
    // Animate out
    this.activeOverlay.style.transform = 'translate(100%, 0)';
    this.activeOverlay.style.opacity = '0';
    
    // Remove after animation
    setTimeout(() => {
      if (this.activeOverlay?.parentNode) {
        this.activeOverlay.parentNode.removeChild(this.activeOverlay);
      }
      this.activeOverlay = null;
    }, this.animationDuration);
  }
}

// Export for use in content script
window.PriceComparisonOverlay = PriceComparisonOverlay;
