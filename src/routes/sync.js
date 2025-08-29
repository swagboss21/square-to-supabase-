const express = require('express');
const router = express.Router();
const { getSyncManager } = require('../services/websocket');
const logger = require('../utils/logger');

// Get current sync status
router.get('/status', (req, res) => {
  try {
    const syncManager = getSyncManager();
    const status = syncManager ? syncManager.getStatus() : { isRunning: false };
    
    res.json({
      success: true,
      ...status, // Spread the status object directly
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Failed to get sync status:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Start full synchronization
router.post('/start', async (req, res) => {
  try {
    const {
      skipRecent = false,
      skipHistorical = false,
      recentDays = 30,
      historicalStartDate = '2022-01-01',
      chunkDays = 7
    } = req.body;

    const syncManager = getSyncManager();
    if (!syncManager) {
      return res.status(500).json({
        success: false,
        error: 'Sync manager not initialized',
        timestamp: new Date().toISOString()
      });
    }

    if (syncManager.isRunning) {
      return res.status(409).json({
        success: false,
        error: 'Sync is already running',
        timestamp: new Date().toISOString()
      });
    }

    // Start sync in background
    syncManager.startFullSync({
      skipRecent,
      skipHistorical,
      recentDays,
      historicalStartDate,
      chunkDays
    }).catch(error => {
      logger.error('Background sync failed:', error);
    });

    res.json({
      success: true,
      message: 'Synchronization started',
      jobId: `sync_${Date.now()}`,
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Failed to start sync:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

// Stop current sync operation
router.post('/stop', async (req, res) => {
  try {
    const syncManager = getSyncManager();
    if (!syncManager) {
      return res.status(500).json({
        success: false,
        error: 'Sync manager not initialized',
        timestamp: new Date().toISOString()
      });
    }

    if (!syncManager.isRunning) {
      return res.json({
        success: false,
        message: 'No sync is currently running',
        timestamp: new Date().toISOString()
      });
    }

    syncManager.isRunning = false;

    res.json({
      success: true,
      message: 'Sync operation stopped',
      timestamp: new Date().toISOString()
    });

  } catch (error) {
    logger.error('Failed to stop sync:', error);
    res.status(500).json({
      success: false,
      error: error.message,
      timestamp: new Date().toISOString()
    });
  }
});

module.exports = router;