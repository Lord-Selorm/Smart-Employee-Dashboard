const jwt = require('jsonwebtoken');
const db = require('../models');

// Protect routes - verify JWT token
const protect = async (req, res, next) => {
  let token;

  // Check for token in headers
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    // Set token from Bearer token in header
    token = req.headers.authorization.split(' ')[1];
  } 
  // Set token from cookie (if using cookies)
  // else if (req.cookies.token) {
    // token = req.cookies.token;
  // }
  
  // Check if no token
  if (!token) {
    return res.status(401).json({ 
      success: false,
      message: 'Not authorized to access this route' 
    });
  }

  try {
    // Verify token
    const decoded = jwt.verify(token, process.env.JWT_SECRET || 'your_jwt_secret');
    
    // Get user from the token
    const user = await db.User.findByPk(decoded.user.id);
    
    if (!user) {
      return res.status(401).json({ 
        success: false,
        message: 'User not found' 
      });
    }
    
    // Add user to request object
    req.user = user;
    next();
  } catch (err) {
    console.error('Auth middleware error:', err);
    
    let message = 'Not authorized to access this route';
    
    if (err.name === 'JsonWebTokenError') {
      message = 'Invalid token';
    } else if (err.name === 'TokenExpiredError') {
      message = 'Token has expired';
    }
    
    return res.status(401).json({ 
      success: false,
      message 
    });
  }
};

// Authorize roles
const authorize = (...roles) => {
  return (req, res, next) => {
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({
        success: false,
        message: `User role ${req.user.role} is not authorized to access this route`
      });
    }
    next();
  };
};

module.exports = {
  protect,
  authorize
};
