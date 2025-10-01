const rateLimit = require('express-rate-limit');
const { RateLimiterMemory } = 'rate-limiter-flexible';
const { getRedisClient } = require('./redis');
const logger = require('./logger');
const { ErrorResponse } = require('./errorResponse');

// In-memory store for rate limiting (fallback)
const memoryLimiter = new RateLimiterMemory({
  points: 100, // 100 requests
  duration: 60, // per 60 seconds
});

// Redis store for distributed rate limiting
let redisLimiter = null;

// Initialize rate limiter with Redis if available
const initRateLimiter = async () => {
  try {
    const redisClient = await getRedisClient();
    if (redisClient) {
      const { RateLimiterRedis } = await import('rate-limiter-flexible');
      
      redisLimiter = new RateLimiterRedis({
        storeClient: redisClient,
        keyPrefix: 'ratelimit',
        points: 100, // 100 requests
        duration: 60, // per 60 seconds
        blockDuration: 60 * 15, // Block for 15 minutes if limit is exceeded
      });
      
      logger.info('Rate limiter initialized with Redis');
    } else {
      logger.warn('Redis not available, using in-memory rate limiter');
    }
  } catch (error) {
    logger.error('Failed to initialize Redis rate limiter, falling back to in-memory:', error);
  }
};

/**
 * Middleware to rate limit API requests
 * @param {Object} options - Rate limiting options
 * @param {number} options.points - Maximum number of points (requests)
 * @param {number} options.duration - Duration in seconds
 * @param {string} options.keyPrefix - Prefix for rate limit key
 * @param {string} options.message - Error message when rate limit is exceeded
 * @returns {Function} Express middleware
 */
const rateLimiter = (options = {}) => {
  const {
    points = 100, // 100 requests
    duration = 60, // per 60 seconds
    keyPrefix = 'api',
    message = 'Too many requests, please try again later.',
  } = options;
  
  return async (req, res, next) => {
    try {
      // Get client IP or user ID if authenticated
      const key = req.user?.id || req.ip;
      
      if (!key) {
        return next();
      }
      
      const limiter = redisLimiter || memoryLimiter;
      
      try {
        // Consume 1 point per request
        await limiter.consume(key, 1);
        next();
      } catch (error) {
        // Rate limit exceeded
        const retryAfter = Math.ceil(error.msBeforeNext / 1000) || 1;
        
        // Set rate limit headers
        res.set({
          'Retry-After': retryAfter,
          'X-RateLimit-Limit': points,
          'X-RateLimit-Remaining': 0,
          'X-RateLimit-Reset': new Date(Date.now() + error.msBeforeNext).toISOString(),
        });
        
        // Log rate limit exceeded
        logger.warn(`Rate limit exceeded for ${key}: ${message}`);
        
        // Send error response
        res.status(429).json({
          success: false,
          error: {
            code: 'RATE_LIMIT_EXCEEDED',
            message,
            retryAfter,
          },
        });
      }
    } catch (error) {
      logger.error('Rate limiter error:', error);
      next(); // Continue to next middleware on error
    }
  };
};

/**
 * Rate limiter for authentication endpoints (stricter limits)
 */
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 5, // Limit each IP to 5 requests per windowMs
  message: 'Too many login attempts, please try again later.',
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});

/**
 * Rate limiter for public APIs (more lenient)
 */
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per windowMs
  standardHeaders: true,
  legacyHeaders: false,
});

/**
 * Rate limiter for sensitive operations (stricter limits)
 */
const sensitiveOperationLimiter = rateLimit({
  windowMs: 60 * 60 * 1000, // 1 hour
  max: 10, // Limit each IP to 10 requests per hour
  message: 'Too many attempts, please try again later.',
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = {
  initRateLimiter,
  rateLimiter,
  authLimiter,
  apiLimiter,
  sensitiveOperationLimiter,
};
