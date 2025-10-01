const rateLimit = require('express-rate-limit');
const { ErrorResponse } = require('../utils/errorResponse');

// Rate limiting middleware
const apiLimiter = rateLimit({
  windowMs: process.env.RATE_LIMIT_WINDOW_MS || 15 * 60 * 1000, // 15 minutes
  max: process.env.RATE_LIMIT_MAX || 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again after 15 minutes',
  handler: (req, res, next, options) => {
    throw new ErrorResponse(
      options.message,
      429 // 429 Too Many Requests
    );
  },
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
  skip: (req) => {
    // Skip rate limiting for certain paths (e.g., health checks)
    const skipPaths = ['/api/health'];
    return skipPaths.some(path => req.path.startsWith(path));
  },
  keyGenerator: (req) => {
    // Use the client's IP address as the key for rate limiting
    // You can also use user ID if the user is authenticated
    return req.ip;
  }
});

// More aggressive rate limiting for auth routes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // limit each IP to 20 requests per windowMs
  message: 'Too many login attempts, please try again after 15 minutes',
  handler: (req, res, next, options) => {
    throw new ErrorResponse(
      options.message,
      429 // 429 Too Many Requests
    );
  }
});

module.exports = {
  apiLimiter,
  authLimiter
};
