const express = require('express');
const router = express.Router();
const squareApi = require('../services/square-api');
const { DatabaseService } = require('../services/database');
const logger = require('../utils/logger');

const db = new DatabaseService();

// Health check endpoint
router.get('/health', async (req, res) => {
  try {
    const health = {
      status: 'healthy',
      timestamp: new Date().toISOString(),
      services: {}
    };

    // Test Square API
    try {
      await squareApi.testConnection();
      health.services.square = { status: 'healthy', message: 'Connected' };
    } catch (error) {
      health.services.square = { status: 'unhealthy', error: error.message };
      health.status = 'degraded';
    }

    // Test Database
    try {
      await db.testConnection();
      health.services.database = { status: 'healthy', message: 'Connected' };
    } catch (error) {
      health.services.database = { status: 'unhealthy', error: error.message };
      health.status = 'degraded';
    }

    const statusCode = health.status === 'healthy' ? 200 : 503;
    res.status(statusCode).json(health);

  } catch (error) {
    logger.error('Health check failed:', error);
    res.status(500).json({
      status: 'unhealthy',
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Get system information
router.get('/info', (req, res) => {
  try {
    const info = {
      name: 'Square Data Sync Pro',
      version: require('../../package.json').version,
      environment: process.env.NODE_ENV,
      uptime: process.uptime(),
      memory: process.memoryUsage(),
      square: squareApi.getApiStats(),
      timestamp: new Date().toISOString()
    };

    res.json(info);
  } catch (error) {
    logger.error('Failed to get system info:', error);
    res.status(500).json({ error: error.message });
  }
});

// Test Square API connection
router.post('/test/square', async (req, res) => {
  try {
    const result = await squareApi.testConnection();
    
    res.json({
      success: true,
      result,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Test database connection
router.post('/test/database', async (req, res) => {
  try {
    await db.testConnection();
    const schema = await db.verifySchema();

    res.json({
      success: true,
      schema,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    res.status(400).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Get synchronization statistics
router.get('/stats', async (req, res) => {
  try {
    const stats = await db.getSyncStats();
    
    res.json({
      success: true,
      stats,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

module.exports = router;