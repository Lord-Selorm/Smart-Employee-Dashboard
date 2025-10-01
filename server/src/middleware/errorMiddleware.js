// Custom error class
class ErrorResponse extends Error {
  constructor(message, statusCode) {
    super(message);
    this.statusCode = statusCode;
    this.status = `${statusCode}`.startsWith('4') ? 'fail' : 'error';
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }
}

// Error handler middleware
const errorHandler = (err, req, res, next) => {
  let error = { ...err };
  error.message = err.message;
  error.statusCode = err.statusCode || 500;
  error.status = error.status || 'error';

  // Log to console for development
  console.error('❌ Error:', err.stack || err);

  // Handle Sequelize errors
  if (err.name === 'SequelizeValidationError' || err.name === 'SequelizeUniqueConstraintError') {
    const messages = err.errors.map(e => e.message);
    error = new ErrorResponse(messages.join('. '), 400);
  } 
  // Handle invalid database IDs
  else if (err.name === 'SequelizeDatabaseError' && err.parent && err.parent.code === '22P02') {
    const message = 'Invalid ID format';
    error = new ErrorResponse(message, 400);
  }
  // Handle duplicate field values
  else if (err.name === 'SequelizeUniqueConstraintError') {
    const value = err.errors[0]?.value || 'field';
    const message = `Duplicate field value: ${value}. Please use another value.`;
    error = new ErrorResponse(message, 400);
  }
  // Handle JWT errors
  else if (err.name === 'JsonWebTokenError') {
    const message = 'Invalid token. Please log in again.';
    error = new ErrorResponse(message, 401);
  } 
  else if (err.name === 'TokenExpiredError') {
    const message = 'Your token has expired. Please log in again.';
    error = new ErrorResponse(message, 401);
  }

  // Handle operational errors
  if (err.isOperational) {
    return res.status(err.statusCode).json({
      status: err.status,
      message: err.message,
    });
  }

  // Log unknown errors
  console.error('💥 UNHANDLED ERROR:', err);

  // Send generic error response
  return res.status(500).json({
    status: 'error',
    message: 'Something went wrong!',
  });
};

// Not found middleware
const notFound = (req, res, next) => {
  const error = new ErrorResponse(`Can't find ${req.originalUrl} on this server!`, 404);
  next(error);
};

module.exports = { errorHandler, notFound };
