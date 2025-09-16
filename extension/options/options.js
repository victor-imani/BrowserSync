// Options page controller for Kenya Deal Compass
import { StorageManager } from '../utils/storage.js';
import { I18n } from '../utils/i18n.js';

class OptionsController {
  constructor() {
    this.storageManager = new StorageManager();
    this.i18n = new I18n();
    this.preferences = {};
    
    this.initializeElements();
    this.setupEventListeners();
    this.loadSettings();
  }

  initializeElements() {
    // Language settings
    this.languageRadios = document.querySelectorAll('input[name="language"]');
    
    // Location settings
    this.locationSelect = document.getElementById('locationSelect');
    
    // Payment methods
    this.paymentCheckboxes = document.querySelectorAll('input[type="checkbox"][value]');
    
    // Notification toggles
    this.dealAlertsToggle = document.getElementById('dealAlerts');
    this.priceDropAlertsToggle = document.getElementById('priceDropAlerts');
    this.weeklyDealsToggle = document.getElementById('weeklyDeals');
    
    // Comparison settings
    this.minimumSavingsSelect = document.getElementById('minimumSavings');
    this.autoShowToggle = document.getElementById('autoShow');
    
    // Privacy settings
    this.analyticsToggle = document.getElementById('analytics');
    
    // Buttons
    this.saveBtn = document.querySelector('[data-testid="button-save-settings"]');
    this.resetBtn = document.querySelector('[data-testid="button-reset-defaults"]');
    this.upgradeBtn = document.querySelector('[data-testid="button-upgrade"]');
    this.exportBtn = document.querySelector('[data-testid="button-export-data"]');
    this.clearBtn = document.querySelector('[data-testid="button-clear-data"]');
  }

  setupEventListeners() {
    // Language change
    this.languageRadios.forEach(radio => {
      radio.addEventListener('change', () => {
        if (radio.checked) {
          this.updateLanguage(radio.value);
        }
      });
    });
    
    // Save settings
    this.saveBtn?.addEventListener('click', () => this.saveSettings());
    
    // Reset to defaults
    this.resetBtn?.addEventListener('click', () => this.resetToDefaults());
    
    // Premium upgrade
    this.upgradeBtn?.addEventListener('click', () => this.handleUpgrade());
    
    // Data management
    this.exportBtn?.addEventListener('click', () => this.exportData());
    this.clearBtn?.addEventListener('click', () => this.clearData());
    
    // Auto-save on input changes
    const autoSaveInputs = [
      this.locationSelect,
      this.minimumSavingsSelect,
      this.dealAlertsToggle,
      this.priceDropAlertsToggle,
      this.weeklyDealsToggle,
      this.autoShowToggle,
      this.analyticsToggle,
      ...this.paymentCheckboxes
    ];
    
    autoSaveInputs.forEach(input => {
      if (input) {
        input.addEventListener('change', () => {
          this.debouncedSave();
        });
      }
    });
  }

  async loadSettings() {
    try {
      this.preferences = await this.storageManager.getPreferences();
      this.populateFormFields();
      
      // Initialize i18n with current language
      await this.i18n.init(this.preferences.language || 'en');
      this.updateTextContent();
      
    } catch (error) {
      console.error('Failed to load settings:', error);
      this.showMessage('Failed to load settings', 'error');
    }
  }

  populateFormFields() {
    // Language
    if (this.preferences.language) {
      const languageRadio = document.querySelector(`input[name="language"][value="${this.preferences.language}"]`);
      if (languageRadio) languageRadio.checked = true;
    }
    
    // Location
    if (this.locationSelect && this.preferences.location) {
      this.locationSelect.value = this.preferences.location;
    }
    
    // Payment methods
    if (this.preferences.paymentMethods) {
      this.paymentCheckboxes.forEach(checkbox => {
        checkbox.checked = this.preferences.paymentMethods.includes(checkbox.value);
      });
    }
    
    // Notifications
    if (this.preferences.notifications) {
      if (this.dealAlertsToggle) {
        this.dealAlertsToggle.checked = this.preferences.notifications.dealAlerts;
      }
      if (this.priceDropAlertsToggle) {
        this.priceDropAlertsToggle.checked = this.preferences.notifications.priceDrops;
      }
      if (this.weeklyDealsToggle) {
        this.weeklyDealsToggle.checked = this.preferences.notifications.weeklyDeals;
      }
    }
    
    // Comparison settings
    if (this.minimumSavingsSelect && this.preferences.minimumSavings !== undefined) {
      this.minimumSavingsSelect.value = this.preferences.minimumSavings.toString();
    }
    
    if (this.autoShowToggle && this.preferences.autoShow !== undefined) {
      this.autoShowToggle.checked = this.preferences.autoShow;
    }
    
    // Privacy
    if (this.analyticsToggle && this.preferences.analytics !== undefined) {
      this.analyticsToggle.checked = this.preferences.analytics;
    }
  }

  async updateLanguage(language) {
    try {
      await this.i18n.setLanguage(language);
      this.updateTextContent();
      this.preferences.language = language;
      await this.storageManager.setPreferences(this.preferences);
      
      this.showMessage('Language updated successfully');
    } catch (error) {
      console.error('Failed to update language:', error);
      this.showMessage('Failed to update language', 'error');
    }
  }

  updateTextContent() {
    document.querySelectorAll('[data-i18n]').forEach(element => {
      const key = element.getAttribute('data-i18n');
      const text = this.i18n.get(key);
      
      if (element.tagName === 'INPUT' && element.type === 'submit') {
        element.value = text;
      } else {
        element.textContent = text;
      }
    });
  }

  gatherFormData() {
    const formData = {
      language: document.querySelector('input[name="language"]:checked')?.value || 'en',
      location: this.locationSelect?.value || 'nairobi',
      paymentMethods: Array.from(this.paymentCheckboxes)
        .filter(cb => cb.checked)
        .map(cb => cb.value),
      notifications: {
        dealAlerts: this.dealAlertsToggle?.checked ?? true,
        priceDrops: this.priceDropAlertsToggle?.checked ?? true,
        weeklyDeals: this.weeklyDealsToggle?.checked ?? false
      },
      minimumSavings: parseInt(this.minimumSavingsSelect?.value || '0'),
      autoShow: this.autoShowToggle?.checked ?? true,
      analytics: this.analyticsToggle?.checked ?? false,
      premium: this.preferences.premium || false,
      lastUpdated: Date.now()
    };
    
    return formData;
  }

  async saveSettings() {
    try {
      const formData = this.gatherFormData();
      await this.storageManager.setPreferences(formData);
      this.preferences = formData;
      
      this.showMessage('Settings saved successfully');
      
      // Notify background script of settings change
      chrome.runtime.sendMessage({
        action: 'settingsUpdated',
        preferences: formData
      });
      
    } catch (error) {
      console.error('Failed to save settings:', error);
      this.showMessage('Failed to save settings', 'error');
    }
  }

  async resetToDefaults() {
    const confirmed = confirm(this.i18n.get('confirmReset') || 'Are you sure you want to reset all settings to defaults?');
    if (!confirmed) return;
    
    try {
      const defaults = {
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
        premium: false
      };
      
      await this.storageManager.setPreferences(defaults);
      this.preferences = defaults;
      this.populateFormFields();
      
      this.showMessage('Settings reset to defaults');
      
    } catch (error) {
      console.error('Failed to reset settings:', error);
      this.showMessage('Failed to reset settings', 'error');
    }
  }

  handleUpgrade() {
    // Open premium upgrade page
    const upgradeUrl = process.env.UPGRADE_URL || 'https://dealcompass.co.ke/premium';
    chrome.tabs.create({ url: upgradeUrl });
  }

  async exportData() {
    try {
      const data = {
        preferences: await this.storageManager.getPreferences(),
        savedDeals: await this.storageManager.getSavedDeals(),
        productAlerts: await this.storageManager.getProductAlerts(),
        exportDate: new Date().toISOString()
      };
      
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      
      const a = document.createElement('a');
      a.href = url;
      a.download = `deal-compass-data-${new Date().toISOString().split('T')[0]}.json`;
      a.click();
      
      URL.revokeObjectURL(url);
      this.showMessage('Data exported successfully');
      
    } catch (error) {
      console.error('Failed to export data:', error);
      this.showMessage('Failed to export data', 'error');
    }
  }

  async clearData() {
    const confirmed = confirm(this.i18n.get('confirmClearData') || 'Are you sure you want to clear all data? This cannot be undone.');
    if (!confirmed) return;
    
    try {
      await chrome.storage.local.clear();
      await chrome.storage.sync.clear();
      
      this.showMessage('All data cleared successfully');
      
      // Reload the page to reset form
      window.location.reload();
      
    } catch (error) {
      console.error('Failed to clear data:', error);
      this.showMessage('Failed to clear data', 'error');
    }
  }

  // Debounced save for auto-save functionality
  debouncedSave = this.debounce(() => {
    this.saveSettings();
  }, 1000);

  debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  showMessage(message, type = 'success') {
    // Create and show toast message
    const toast = document.createElement('div');
    toast.className = `toast toast-${type}`;
    toast.style.cssText = `
      position: fixed;
      top: 20px;
      right: 20px;
      background: ${type === 'error' ? 'var(--destructive)' : 'var(--success)'};
      color: white;
      padding: 12px 20px;
      border-radius: var(--radius);
      font-size: 14px;
      font-weight: 500;
      z-index: 1000;
      box-shadow: 0 10px 25px rgba(0,0,0,0.2);
      transform: translateX(100%);
      transition: transform 0.3s ease;
    `;
    toast.textContent = message;
    
    document.body.appendChild(toast);
    
    // Animate in
    requestAnimationFrame(() => {
      toast.style.transform = 'translateX(0)';
    });
    
    // Remove after 3 seconds
    setTimeout(() => {
      toast.style.transform = 'translateX(100%)';
      setTimeout(() => {
        if (toast.parentNode) {
          toast.parentNode.removeChild(toast);
        }
      }, 300);
    }, 3000);
  }
}

// Initialize when DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  new OptionsController();
});
