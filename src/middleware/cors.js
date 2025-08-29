// Simple middleware files to get started - these will be expanded later

// CORS middleware
const corsMiddleware = require('cors')({
  origin: process.env.CORS_ORIGIN || 'http://localhost:5173',
  credentials: true
});

// Rate limiter
const rateLimit = require('express-rate-limit');
const rateLimiter = rateLimit({
  windowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS) || 900000, // 15 minutes
  max: parseInt(process.env.RATE_LIMIT_MAX_REQUESTS) || 100,
  message: 'Too many requests from this IP, please try again later.'
});

// Error handler
const errorHandler = (err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({
    success: false,
    error: process.env.NODE_ENV === 'production' 
      ? 'Internal server error' 
      : err.message
  });
};

module.exports = {
  corsMiddleware,
  rateLimiter,
  errorHandler
};