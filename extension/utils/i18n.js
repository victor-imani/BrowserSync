// Internationalization utility for Kenya Deal Compass extension
export class I18n {
  constructor() {
    this.currentLanguage = 'en';
    this.messages = {};
    this.fallbackMessages = {};
  }

  // Initialize i18n with language
  async init(language = 'en') {
    this.currentLanguage = language;
    
    try {
      // Load messages for current language
      await this.loadMessages(language);
      
      // Load fallback messages (English) if current language is not English
      if (language !== 'en') {
        await this.loadMessages('en', true);
      }
      
      return true;
    } catch (error) {
      console.error('Failed to initialize i18n:', error);
      // Fall back to English
      if (language !== 'en') {
        this.currentLanguage = 'en';
        await this.loadMessages('en');
      }
      return false;
    }
  }

  // Load messages for a specific language
  async loadMessages(language, isFallback = false) {
    try {
      const response = await fetch(chrome.runtime.getURL(`locales/${language}/messages.json`));
      if (!response.ok) {
        throw new Error(`Failed to load messages for ${language}`);
      }
      
      const messages = await response.json();
      
      if (isFallback) {
        this.fallbackMessages = messages;
      } else {
        this.messages = messages;
      }
      
      return messages;
    } catch (error) {
      console.error(`Failed to load ${language} messages:`, error);
      throw error;
    }
  }

  // Get translated message
  get(key, substitutions = []) {
    try {
      // Try current language first
      let messageData = this.messages[key];
      
      // Fall back to English if not found
      if (!messageData && this.fallbackMessages[key]) {
        messageData = this.fallbackMessages[key];
      }
      
      // Return key if no translation found
      if (!messageData) {
        console.warn(`Translation missing for key: ${key}`);
        return key;
      }
      
      let message = messageData.message || messageData;
      
      // Handle substitutions
      if (substitutions.length > 0) {
        substitutions.forEach((substitution, index) => {
          const placeholder = `$${index + 1}`;
          message = message.replace(new RegExp(`\\${placeholder}`, 'g'), substitution);
        });
      }
      
      return message;
    } catch (error) {
      console.error(`Error getting translation for ${key}:`, error);
      return key;
    }
  }

  // Set language and reload messages
  async setLanguage(language) {
    if (language === this.currentLanguage) {
      return true;
    }
    
    try {
      await this.init(language);
      
      // Store language preference
      await chrome.storage.sync.set({
        'dealCompass_language': language
      });
      
      return true;
    } catch (error) {
      console.error('Failed to set language:', error);
      return false;
    }
  }

  // Get current language
  getCurrentLanguage() {
    return this.currentLanguage;
  }

  // Get available languages
  getAvailableLanguages() {
    return [
      { code: 'en', name: 'English', nativeName: 'English' },
      { code: 'sw', name: 'Swahili', nativeName: 'Kiswahili' }
    ];
  }

  // Format currency
  formatCurrency(amount, currency = 'KSh') {
    try {
      const formatter = new Intl.NumberFormat(this.getLocale(), {
        style: 'decimal',
        minimumFractionDigits: 0,
        maximumFractionDigits: 0
      });
      
      return `${currency} ${formatter.format(amount)}`;
    } catch (error) {
      console.error('Error formatting currency:', error);
      return `${currency} ${amount.toLocaleString()}`;
    }
  }

  // Format number
  formatNumber(number) {
    try {
      const formatter = new Intl.NumberFormat(this.getLocale());
      return formatter.format(number);
    } catch (error) {
      console.error('Error formatting number:', error);
      return number.toLocaleString();
    }
  }

  // Format date/time
  formatDate(date, options = {}) {
    try {
      const formatter = new Intl.DateTimeFormat(this.getLocale(), {
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        ...options
      });
      
      return formatter.format(new Date(date));
    } catch (error) {
      console.error('Error formatting date:', error);
      return new Date(date).toLocaleDateString();
    }
  }

  // Format relative time (e.g., "2 hours ago")
  formatRelativeTime(timestamp) {
    try {
      const now = Date.now();
      const diff = now - timestamp;
      
      const rtf = new Intl.RelativeTimeFormat(this.getLocale(), { numeric: 'auto' });
      
      const minutes = Math.floor(diff / (1000 * 60));
      const hours = Math.floor(diff / (1000 * 60 * 60));
      const days = Math.floor(diff / (1000 * 60 * 60 * 24));
      
      if (minutes < 1) {
        return this.get('justNow');
      } else if (minutes < 60) {
        return rtf.format(-minutes, 'minute');
      } else if (hours < 24) {
        return rtf.format(-hours, 'hour');
      } else {
        return rtf.format(-days, 'day');
      }
    } catch (error) {
      console.error('Error formatting relative time:', error);
      const minutes = Math.floor((Date.now() - timestamp) / (1000 * 60));
      return `${minutes} minutes ago`;
    }
  }

  // Get locale for Intl formatting
  getLocale() {
    const localeMap = {
      'en': 'en-KE',
      'sw': 'sw-KE'
    };
    
    return localeMap[this.currentLanguage] || 'en-KE';
  }

  // Get text direction (for RTL languages)
  getTextDirection() {
    const rtlLanguages = []; // Add RTL language codes if needed
    return rtlLanguages.includes(this.currentLanguage) ? 'rtl' : 'ltr';
  }

  // Pluralization helper
  plural(count, singularKey, pluralKey) {
    const key = count === 1 ? singularKey : pluralKey;
    return this.get(key, [count]);
  }

  // Context-aware translations
  getContext(key, context, substitutions = []) {
    const contextKey = `${key}_${context}`;
    
    // Try context-specific key first
    if (this.messages[contextKey] || this.fallbackMessages[contextKey]) {
      return this.get(contextKey, substitutions);
    }
    
    // Fall back to base key
    return this.get(key, substitutions);
  }

  // Update all elements with data-i18n attributes
  updatePageText() {
    document.querySelectorAll('[data-i18n]').forEach(element => {
      const key = element.getAttribute('data-i18n');
      const substitutions = element.getAttribute('data-i18n-substitutions');
      
      let text = this.get(key);
      
      if (substitutions) {
        try {
          const subs = JSON.parse(substitutions);
          text = this.get(key, subs);
        } catch (error) {
          console.warn('Invalid substitutions format:', substitutions);
        }
      }
      
      // Update text content or value based on element type
      if (element.tagName === 'INPUT' && 
          (element.type === 'submit' || element.type === 'button')) {
        element.value = text;
      } else if (element.hasAttribute('placeholder')) {
        element.placeholder = text;
      } else if (element.hasAttribute('title')) {
        element.title = text;
      } else {
        element.textContent = text;
      }
    });
  }

  // Auto-detect user language
  async autoDetectLanguage() {
    try {
      // Check stored preference first
      const stored = await chrome.storage.sync.get('dealCompass_language');
      if (stored.dealCompass_language) {
        return stored.dealCompass_language;
      }
      
      // Check browser language
      const browserLang = navigator.language || navigator.userLanguage;
      const langCode = browserLang.split('-')[0];
      
      // Check if we support the browser language
      const availableLanguages = this.getAvailableLanguages();
      const supported = availableLanguages.find(lang => lang.code === langCode);
      
      return supported ? langCode : 'en';
    } catch (error) {
      console.error('Error auto-detecting language:', error);
      return 'en';
    }
  }
}

// Create and export singleton instance
export const i18n = new I18n();

// Auto-initialize with detected language
(async () => {
  try {
    const language = await i18n.autoDetectLanguage();
    await i18n.init(language);
  } catch (error) {
    console.error('Failed to auto-initialize i18n:', error);
  }
})();
