const fs = require('fs');
const path = require('path');
const { isObject, merge } = require('lodash');
const logger = require('./logger');

// Default configuration
const DEFAULT_CONFIG = {
  locales: ['en'],
  defaultLocale: 'en',
  directory: path.join(process.cwd(), 'locales'),
  autoReload: process.env.NODE_ENV !== 'production',
  updateFiles: false,
  objectNotation: true,
  api: {
    __ns: 'translation',
    __lng: 'lang',
    __nsseparator: '.',
    keyseparator: '.',
  },
};

class I18n {
  constructor(config = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.translations = new Map();
    this.init();
  }

  /**
   * Initialize the i18n instance
   */
  init() {
    try {
      // Create locales directory if it doesn't exist
      if (!fs.existsSync(this.config.directory)) {
        fs.mkdirSync(this.config.directory, { recursive: true });
        logger.info(`Created locales directory: ${this.config.directory}`);
      }

      // Load translations
      this.loadTranslations();

      // Set up file watcher for auto-reload in development
      if (this.config.autoReload) {
        this.setupWatcher();
      }

      logger.info(`i18n initialized with locales: ${this.config.locales.join(', ')}`);
    } catch (error) {
      logger.error('Failed to initialize i18n:', error);
      throw error;
    }
  }

  /**
   * Load translations from files
   */
  loadTranslations() {
    try {
      this.translations.clear();

      // Load each locale
      this.config.locales.forEach(locale => {
        const filePath = path.join(this.config.directory, `${locale}.json`);
        
        // Initialize with empty object if file doesn't exist
        if (!fs.existsSync(filePath)) {
          if (this.config.updateFiles) {
            this.saveLocale(locale, {});
          }
          this.translations.set(locale, {});
          return;
        }

        // Load and parse the translation file
        try {
          const content = fs.readFileSync(filePath, 'utf8');
          const data = JSON.parse(content);
          this.translations.set(locale, data);
          logger.debug(`Loaded translations for locale: ${locale}`);
        } catch (error) {
          logger.error(`Error loading locale ${locale}:`, error);
          this.translations.set(locale, {});
        }
      });

      return this.translations;
    } catch (error) {
      logger.error('Error loading translations:', error);
      throw error;
    }
  }

  /**
   * Set up file watcher for auto-reloading translations
   */
  setupWatcher() {
    try {
      if (this.watcher) {
        this.watcher.close();
      }

      this.watcher = fs.watch(this.config.directory, (eventType, filename) => {
        if (eventType === 'change' && filename.endsWith('.json')) {
          const locale = path.basename(filename, '.json');
          if (this.config.locales.includes(locale)) {
            logger.debug(`Reloading translations for locale: ${locale}`);
            this.loadTranslations();
          }
        }
      });

      this.watcher.on('error', error => {
        logger.error('File watcher error:', error);
      });
    } catch (error) {
      logger.error('Error setting up file watcher:', error);
    }
  }

  /**
   * Save locale data to file
   * @param {string} locale - Locale code (e.g., 'en', 'es')
   * @param {Object} data - Translation data
   */
  saveLocale(locale, data) {
    try {
      if (!this.config.updateFiles) {
        throw new Error('Automatic file updates are disabled');
      }

      const filePath = path.join(this.config.directory, `${locale}.json`);
      const content = JSON.stringify(data, null, 2) + '\n';
      
      fs.writeFileSync(filePath, content, 'utf8');
      logger.debug(`Saved translations for locale: ${locale}`);
      
      // Update in-memory translations
      this.translations.set(locale, data);
      
      return true;
    } catch (error) {
      logger.error(`Error saving locale ${locale}:`, error);
      throw error;
    }
  }

  /**
   * Get translation for a key
   * @param {string} key - Translation key (can use dot notation)
   * @param {Object} options - Translation options
   * @returns {string} Translated string
   */
  t(key, options = {}) {
    const {
      lng = this.config.defaultLocale,
      count,
      defaultValue = key,
      ...replacements
    } = options;

    // Check if locale exists
    if (!this.translations.has(lng)) {
      logger.warn(`Locale not found: ${lng}, falling back to ${this.config.defaultLocale}`);
      return this.t(key, { ...options, lng: this.config.defaultLocale });
    }

    const translations = this.translations.get(lng);
    let result = this.getNestedValue(translations, key);

    // If translation not found, try default locale
    if (result === undefined && lng !== this.config.defaultLocale) {
      logger.debug(`Translation not found for key '${key}' in locale '${lng}', trying default locale`);
      return this.t(key, { ...options, lng: this.config.defaultLocale });
    }

    // If still not found, return the key or default value
    if (result === undefined) {
      logger.debug(`Translation not found for key '${key}'`);
      
      // Auto-add missing keys in development
      if (this.config.updateFiles && this.config.autoReload) {
        this.addMissingKey(key, defaultValue, lng);
      }
      
      return defaultValue || key;
    }

    // Handle pluralization
    if (count !== undefined && isObject(result)) {
      const pluralKey = this.getPluralForm(count, lng);
      result = result[pluralKey] || result.other || result;
    }

    // Replace placeholders
    if (typeof result === 'string' && Object.keys(replacements).length > 0) {
      result = this.replacePlaceholders(result, replacements);
    }

    return result;
  }

  /**
   * Get nested value from object using dot notation
   * @private
   */
  getNestedValue(obj, path) {
    if (!obj || !path) return undefined;
    
    const keys = path.split('.');
    let result = obj;
    
    for (const key of keys) {
      if (result === null || typeof result !== 'object') return undefined;
      result = result[key];
      if (result === undefined) return undefined;
    }
    
    return result;
  }

  /**
   * Replace placeholders in a string
   * @private
   */
  replacePlaceholders(str, replacements) {
    return str.replace(/\{\{([^}]+)\}\}/g, (match, key) => {
      const value = replacements[key.trim()];
      return value !== undefined ? value : match;
    });
  }

  /**
   * Get plural form for a count
   * @private
   */
  getPluralForm(count, locale) {
    // Basic pluralization rules for common languages
    const pluralRules = {
      en: (n) => n === 1 ? 'one' : 'other',
      es: (n) => n === 1 ? 'one' : 'other',
      fr: (n) => n === 0 || n === 1 ? 'one' : 'other',
      de: (n) => n === 1 ? 'one' : 'other',
      ru: (n) => {
        const mod10 = n % 10;
        const mod100 = n % 100;
        
        if (mod10 === 1 && mod100 !== 11) return 'one';
        if ([2, 3, 4].includes(mod10) && ![12, 13, 14].includes(mod100)) return 'few';
        if (mod10 === 0 || [5, 6, 7, 8, 9].includes(mod10) || [11, 12, 13, 14].includes(mod100)) return 'many';
        return 'other';
      },
      // Add more languages as needed
    };

    const rule = pluralRules[locale] || pluralRules.en;
    return rule(count);
  }

  /**
   * Add a missing translation key
   * @private
   */
  addMissingKey(key, value, locale) {
    try {
      const translations = this.translations.get(locale) || {};
      const keys = key.split('.');
      let current = translations;
      
      // Navigate to the parent object
      for (let i = 0; i < keys.length - 1; i++) {
        const k = keys[i];
        if (!current[k] || typeof current[k] !== 'object') {
          current[k] = {};
        }
        current = current[k];
      }
      
      // Add the key if it doesn't exist
      const lastKey = keys[keys.length - 1];
      if (current[lastKey] === undefined) {
        current[lastKey] = value || key;
        this.saveLocale(locale, translations);
        logger.debug(`Added missing key '${key}' to locale '${locale}'`);
      }
    } catch (error) {
      logger.error(`Error adding missing key '${key}':`, error);
    }
  }

  /**
   * Add translations for a locale
   * @param {string} locale - Locale code
   * @param {Object} translations - Translation data
   * @param {boolean} [mergeWithExisting=true] - Whether to merge with existing translations
   */
  addTranslations(locale, translations, mergeWithExisting = true) {
    try {
      if (!this.config.locales.includes(locale)) {
        this.config.locales.push(locale);
      }
      
      const existing = this.translations.get(locale) || {};
      const newTranslations = mergeWithExisting 
        ? merge({}, existing, translations) 
        : translations;
      
      this.translations.set(locale, newTranslations);
      
      if (this.config.updateFiles) {
        this.saveLocale(locale, newTranslations);
      }
      
      return true;
    } catch (error) {
      logger.error(`Error adding translations for locale '${locale}':`, error);
      throw error;
    }
  }

  /**
   * Get all translations for a locale
   * @param {string} locale - Locale code
   * @returns {Object} Translations object
   */
  getTranslations(locale) {
    return this.translations.get(locale) || {};
  }

  /**
   * Get all available locales
   * @returns {string[]} Array of locale codes
   */
  getLocales() {
    return [...this.translations.keys()];
  }

  /**
   * Middleware for Express.js
   */
  middleware() {
    return (req, res, next) => {
      // Get language from header, query param, or cookie
      const lang = (
        req.query[this.config.api.__lng] ||
        req.cookies?.[`i18n_${this.config.api.__ns}`] ||
        req.acceptsLanguages(this.config.locales) ||
        this.config.defaultLocale
      );

      // Add i18n to request object
      req.i18n = {
        t: (key, options = {}) => this.t(key, { ...options, lng: options.lng || lang }),
        getLocale: () => lang,
        getLocales: () => this.getLocales(),
        changeLanguage: (newLang) => {
          if (this.config.locales.includes(newLang)) {
            // Set language in cookie
            res.cookie(`i18n_${this.config.api.__ns}`, newLang, { 
              maxAge: 365 * 24 * 60 * 60 * 1000, // 1 year
              httpOnly: true 
            });
            return newLang;
          }
          return lang;
        },
      };

      // Add response locals
      res.locals.i18n = req.i18n;
      res.locals.currentLocale = lang;

      next();
    };
  }

  /**
   * Close resources (e.g., file watchers)
   */
  close() {
    if (this.watcher) {
      this.watcher.close();
      this.watcher = null;
    }
  }
}

// Singleton instance
let instance = null;

/**
 * Initialize the i18n instance
 * @param {Object} config - Configuration options
 * @returns {I18n} The i18n instance
 */
function initI18n(config = {}) {
  if (!instance) {
    instance = new I18n(config);
  }
  return instance;
}

/**
 * Get the i18n instance
 * @returns {I18n} The i18n instance
 * @throws {Error} If i18n is not initialized
 */
function getI18n() {
  if (!instance) {
    throw new Error('i18n not initialized. Call initI18n() first.');
  }
  return instance;
}

module.exports = {
  I18n,
  initI18n,
  getI18n,
  t: (key, options) => getI18n().t(key, options),
};
