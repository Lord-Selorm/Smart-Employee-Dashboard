const { getI18n } = require('../utils/i18n');
const logger = require('../utils/logger');

/**
 * Middleware to handle i18n for Express.js
 * This should be added after cookie-parser and express.json() middlewares
 */
function i18nMiddleware() {
  const i18n = getI18n();
  
  return (req, res, next) => {
    try {
      // Get language from (in order of priority):
      // 1. URL query parameter (e.g., ?lang=en)
      // 2. Cookie
      // 3. Accept-Language header
      // 4. Default locale from config
      const lang = (
        req.query.lang ||
        (req.cookies && req.cookies.locale) ||
        req.acceptsLanguages(i18n.config.locales) ||
        i18n.config.defaultLocale
      );
      
      // Validate the language
      const locale = i18n.config.locales.includes(lang) ? lang : i18n.config.defaultLocale;
      
      // Add i18n functions to request object
      req.i18n = {
        // Main translation function
        t: (key, options = {}) => i18n.t(key, { ...options, lng: options.lng || locale }),
        
        // Get current locale
        getLocale: () => locale,
        
        // Get all available locales
        getLocales: () => i18n.config.locales,
        
        // Change locale for the current request
        changeLanguage: (newLocale) => {
          if (i18n.config.locales.includes(newLocale)) {
            // Set language in cookie (1 year expiration)
            res.cookie('locale', newLocale, { 
              maxAge: 365 * 24 * 60 * 60 * 1000,
              httpOnly: true,
              secure: process.env.NODE_ENV === 'production',
              sameSite: 'lax'
            });
            return newLocale;
          }
          return locale;
        },
        
        // Get all translations for the current locale (useful for client-side rendering)
        getTranslations: (namespace) => {
          const translations = i18n.getTranslations(locale);
          return namespace ? translations[namespace] : translations;
        }
      };
      
      // Add to response locals for views/templates
      res.locals.i18n = req.i18n;
      res.locals.currentLocale = locale;
      
      // Add helper methods to response
      res.__ = req.i18n.t;
      
      next();
    } catch (error) {
      logger.error('i18n middleware error:', error);
      // Continue to next middleware even if i18n fails
      next();
    }
  };
}

module.exports = i18nMiddleware;
