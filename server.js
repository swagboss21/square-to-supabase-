require('dotenv').config();
const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

// Import configurations
const { corsMiddleware } = require('./src/middleware/cors');
const { errorHandler } = require('./src/middleware/error');
const { rateLimiter } = require('./src/middleware/auth');
const logger = require('./src/utils/logger');

// Import routes
const apiRoutes = require('./src/routes/api');
const syncRoutes = require('./src/routes/sync');
const authRoutes = require('./src/routes/auth');

// Import services
const { initializeWebSocket } = require('./src/services/websocket');
const { initializeQueue } = require('./src/utils/queue');
const { testConnections } = require('./src/services/database');

const app = express();
const server = http.createServer(app);

// Initialize Socket.IO
const io = new Server(server, {
  cors: {
    origin: process.env.CORS_ORIGIN || "http://localhost:5173",
    methods: ["GET", "POST"]
  }
});

// Global middleware
app.use(require('helmet')());
app.use(require('compression')());
app.use(corsMiddleware);
app.use(rateLimiter);
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Request logging
app.use((req, res, next) => {
  logger.info(`${req.method} ${req.path}`, {
    ip: req.ip,
    userAgent: req.get('User-Agent'),
    timestamp: new Date().toISOString()
  });
  next();
});

// Health check endpoint
app.get('/health', (req, res) => {
  res.json({
    status: 'healthy',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    environment: process.env.NODE_ENV,
    version: require('./package.json').version
  });
});

// API routes
app.use('/api/v1', apiRoutes);
app.use('/api/v1/sync', syncRoutes);
app.use('/auth', authRoutes);

// Serve static files in production
if (process.env.NODE_ENV === 'production') {
  app.use(express.static(path.join(__dirname, 'frontend/dist')));
  
  app.get('*', (req, res) => {
    res.sendFile(path.join(__dirname, 'frontend/dist/index.html'));
  });
}

// WebSocket initialization
initializeWebSocket(io);

// Error handling
app.use(errorHandler);

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully');
  
  server.close(() => {
    logger.info('HTTP server closed');
    process.exit(0);
  });
});

process.on('unhandledRejection', (reason, promise) => {
  logger.error('Unhandled Rejection at:', {
    promise,
    reason: reason.stack || reason
  });
});

process.on('uncaughtException', (error) => {
  logger.error('Uncaught Exception:', {
    error: error.stack || error
  });
  process.exit(1);
});

// Initialize application
async function startServer() {
  try {
    // Test database connections (non-blocking)
    logger.info('Testing database connections...');
    try {
      await testConnections();
      logger.info('✅ All database connections successful');
    } catch (error) {
      logger.warn('⚠️ Some database connections failed, continuing startup...', { error: error.message });
    }
    
    // Initialize job queue (non-blocking)
    logger.info('Initializing job queue...');
    try {
      await initializeQueue();
      logger.info('✅ Job queue initialized');
    } catch (error) {
      logger.warn('⚠️ Job queue initialization failed, continuing without queue...', { error: error.message });
    }
    
    // Start server
    const PORT = process.env.PORT || 3001;
    const HOST = process.env.HOST || 'localhost';
    
    server.listen(PORT, HOST, () => {
      logger.info(`🚀 Square Data Sync Pro server running on http://${HOST}:${PORT}`, {
        environment: process.env.NODE_ENV,
        port: PORT,
        host: HOST
      });
      
      if (process.env.NODE_ENV === 'development') {
        logger.info(`📊 Frontend development server: http://localhost:5173`);
        logger.info(`🔧 API documentation: http://${HOST}:${PORT}/api/v1/docs`);
      }
    });
    
  } catch (error) {
    logger.error('Failed to start server:', error);
    process.exit(1);
  }
}

// Export for testing
module.exports = app;

// Start server if not in test environment
if (require.main === module) {
  startServer();
}