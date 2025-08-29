// Simple logger implementation to get started
const winston = require('winston');
const path = require('path');

// Create logs directory if it doesn't exist
const fs = require('fs');
const logsDir = path.join(process.cwd(), 'logs');
if (!fs.existsSync(logsDir)) {
  fs.mkdirSync(logsDir, { recursive: true });
}

// Create logger instance
const logger = winston.createLogger({
  level: process.env.LOG_LEVEL || 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.errors({ stack: true }),
    winston.format.json()
  ),
  defaultMeta: { 
    service: 'square-data-sync',
    environment: process.env.NODE_ENV || 'development'
  },
  transports: [
    new winston.transports.Console({
      format: winston.format.combine(
        winston.format.colorize(),
        winston.format.simple()
      )
    }),
    new winston.transports.File({ 
      filename: path.join(logsDir, 'error.log'), 
      level: 'error' 
    }),
    new winston.transports.File({ 
      filename: path.join(logsDir, 'combined.log') 
    })
  ]
});

// Enhanced logging methods
const enhancedLogger = {
  error: (message, meta = {}) => {
    logger.error(message, { ...meta, timestamp: new Date().toISOString() });
  },

  warn: (message, meta = {}) => {
    logger.warn(message, { ...meta, timestamp: new Date().toISOString() });
  },

  info: (message, meta = {}) => {
    logger.info(message, { ...meta, timestamp: new Date().toISOString() });
  },

  debug: (message, meta = {}) => {
    logger.debug(message, { ...meta, timestamp: new Date().toISOString() });
  },

  sync: {
    start: (operation, meta = {}) => {
      logger.info(`🚀 Starting ${operation}`, { operation, phase: 'start', ...meta });
    },
    
    complete: (operation, stats = {}) => {
      logger.info(`✅ Completed ${operation}`, { operation, phase: 'complete', stats });
    },
    
    error: (operation, error) => {
      logger.error(`❌ Error in ${operation}: ${error.message}`, { 
        operation, 
        phase: 'error', 
        error: error.message,
        stack: error.stack 
      });
    }
  }
};

module.exports = enhancedLogger;