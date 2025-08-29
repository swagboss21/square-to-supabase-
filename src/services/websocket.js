const logger = require('../utils/logger');
const SyncManager = require('./sync-manager');

let globalSyncManager;

function initializeWebSocket(io) {
  // Create global sync manager instance
  globalSyncManager = new SyncManager();
  
  io.on('connection', (socket) => {
    logger.info(`WebSocket client connected: ${socket.id}`);
    
    // Send current sync status on connection
    socket.emit('sync:status', globalSyncManager.getStatus());
    
    // Handle sync start request
    socket.on('start-sync', async (options) => {
      try {
        logger.info('WebSocket sync start requested:', options);
        
        // Start sync in background
        globalSyncManager.startFullSync(options)
          .then(stats => {
            socket.emit('sync:completed', { stats });
          })
          .catch(error => {
            socket.emit('sync:error', { error: error.message });
          });
          
        socket.emit('sync:started', { message: 'Sync started successfully' });
        
      } catch (error) {
        logger.error('WebSocket sync start failed:', error);
        socket.emit('sync:error', { error: error.message });
      }
    });
    
    // Handle sync stop request
    socket.on('stop-sync', async () => {
      try {
        logger.info('WebSocket sync stop requested');
        globalSyncManager.isRunning = false;
        socket.emit('sync:stopped', { message: 'Sync stopped' });
      } catch (error) {
        logger.error('WebSocket sync stop failed:', error);
        socket.emit('sync:error', { error: error.message });
      }
    });
    
    // Handle status request
    socket.on('get-status', () => {
      socket.emit('sync:status', globalSyncManager.getStatus());
    });
    
    // Forward all sync manager events to WebSocket clients
    globalSyncManager.on('sync:started', (data) => {
      io.emit('sync:started', data);
    });
    
    globalSyncManager.on('sync:completed', (data) => {
      io.emit('sync:completed', data);
    });
    
    globalSyncManager.on('sync:error', (data) => {
      io.emit('sync:error', data);
    });
    
    globalSyncManager.on('phase:started', (data) => {
      io.emit('phase:started', data);
    });
    
    globalSyncManager.on('phase:completed', (data) => {
      io.emit('phase:completed', data);
    });
    
    globalSyncManager.on('batch:processed', (data) => {
      io.emit('batch:processed', data);
    });
    
    globalSyncManager.on('connection:tested', (data) => {
      io.emit('connection:tested', data);
    });
    
    socket.on('disconnect', () => {
      logger.info(`WebSocket client disconnected: ${socket.id}`);
    });
  });
  
  logger.info('WebSocket server initialized');
}

// Export global sync manager for use in API routes
function getSyncManager() {
  return globalSyncManager;
}

module.exports = {
  initializeWebSocket,
  getSyncManager
};