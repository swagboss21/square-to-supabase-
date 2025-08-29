// Error handling middleware
const logger = require('../utils/logger');

const errorHandler = (err, req, res, next) => {
  logger.error('Express Error Handler:', {
    error: err.message,
    stack: err.stack,
    method: req.method,
    path: req.path,
    body: req.body
  });

  res.status(err.status || 500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : err.message,
    timestamp: new Date().toISOString()
  });
};

module.exports = {
  errorHandler
};