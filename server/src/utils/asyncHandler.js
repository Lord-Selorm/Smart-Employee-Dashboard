/**
 * Async handler to wrap around async/await route handlers
 * This eliminates the need to write try/catch blocks in each route handler
 * and ensures that errors are passed to the error handling middleware
 */
const asyncHandler = (fn) => (req, res, next) => {
  // Return a new function that wraps the original async function
  // and catches any errors that occur during its execution
  Promise.resolve(fn(req, res, next)).catch(next);
};

module.exports = asyncHandler;
