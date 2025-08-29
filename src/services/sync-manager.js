const squareApi = require('./square-api');
const { DatabaseService } = require('./database');
const logger = require('../utils/logger');
const { EventEmitter } = require('events');
const { v4: uuidv4 } = require('uuid');

class SyncManager extends EventEmitter {
  constructor() {
    super();
    this.db = new DatabaseService();
    this.isRunning = false;
    this.currentJob = null;
    this.syncSessionId = null;
    this.stats = {
      totalOrders: 0,
      totalLineItems: 0,
      totalTaxes: 0,
      totalDiscounts: 0,
      totalFulfillments: 0,
      errors: 0,
      startTime: null,
      endTime: null,
      duration: null
    };
  }

  /**
   * Start a complete data synchronization
   */
  async startFullSync(options = {}) {
    if (this.isRunning) {
      throw new Error('Sync is already running');
    }

    this.isRunning = true;
    this.syncSessionId = uuidv4();
    this.stats = {
      totalOrders: 0,
      totalLineItems: 0,
      totalTaxes: 0,
      totalDiscounts: 0,
      totalFulfillments: 0,
      errors: 0,
      startTime: new Date(),
      endTime: null,
      duration: null
    };

    const {
      skipRecent = false,
      skipHistorical = false,
      recentDays = 30,
      historicalStartDate = '2022-01-01',
      chunkDays = 7
    } = options;

    try {
      logger.sync.start('full_sync', { ...options, syncSessionId: this.syncSessionId });
      this.emit('sync:started', { options, syncSessionId: this.syncSessionId });

      // Phase 1: Test connections
      await this.testConnections();

      // Phase 2: Sync recent data (if not skipped)
      if (!skipRecent) {
        await this.syncRecentData(recentDays);
      }

      // Phase 3: Sync historical data (if not skipped)
      if (!skipHistorical) {
        await this.syncHistoricalData(historicalStartDate, chunkDays);
      }

      // Complete
      this.stats.endTime = new Date();
      this.stats.duration = this.stats.endTime - this.stats.startTime;

      logger.sync.complete('full_sync', { ...this.stats, syncSessionId: this.syncSessionId });
      this.emit('sync:completed', { stats: this.stats, syncSessionId: this.syncSessionId });

      return this.stats;

    } catch (error) {
      this.stats.errors++;
      this.stats.endTime = new Date();
      this.stats.duration = this.stats.endTime - this.stats.startTime;

      logger.sync.error('full_sync', error);
      this.emit('sync:error', { error: error.message, stats: this.stats, syncSessionId: this.syncSessionId });
      
      throw error;
    } finally {
      this.isRunning = false;
      this.currentJob = null;
      this.syncSessionId = null;
    }
  }

  /**
   * Test all connections
   */
  async testConnections() {
    this.emit('phase:started', { phase: 'connections', description: 'Testing API connections' });

    try {
      // Test Square API
      const squareResult = await squareApi.testConnection();
      this.emit('connection:tested', { service: 'square', success: true, data: squareResult });

      // Test Database
      await this.db.testConnection();
      const schema = await this.db.verifySchema();
      this.emit('connection:tested', { service: 'database', success: true, data: schema });

      this.emit('phase:completed', { phase: 'connections' });

    } catch (error) {
      this.emit('phase:error', { phase: 'connections', error: error.message });
      throw error;
    }
  }

  /**
   * Sync recent data (last N days)
   */
  async syncRecentData(days = 30) {
    const phase = 'recent';
    this.emit('phase:started', { 
      phase, 
      description: `Syncing recent data (last ${days} days)`,
      syncSessionId: this.syncSessionId
    });

    try {
      const endDate = new Date();
      const startDate = new Date();
      startDate.setDate(startDate.getDate() - days);

      logger.info(`Syncing recent orders: ${startDate.toISOString()} to ${endDate.toISOString()}`);

      let totalProcessed = 0;
      for await (const batch of squareApi.getOrdersInDateRange(
        startDate.toISOString(),
        endDate.toISOString()
      )) {
        if (!this.isRunning) {
          throw new Error('Sync was cancelled');
        }

        const counts = await this.db.processBatch(batch.orders, this.syncSessionId);
        
        this.stats.totalOrders += counts.orders;
        this.stats.totalLineItems += counts.lineItems;
        this.stats.totalTaxes += counts.taxes;
        this.stats.totalDiscounts += counts.discounts;
        this.stats.totalFulfillments += counts.fulfillments;
        this.stats.errors += counts.errors;

        totalProcessed += batch.orders.length;

        this.emit('batch:processed', {
          phase,
          batchSize: batch.orders.length,
          totalProcessed,
          counts,
          hasMore: batch.hasMore,
          syncSessionId: this.syncSessionId
        });

        logger.info(`Recent batch processed: ${batch.orders.length} orders (total: ${totalProcessed})`);
      }

      this.emit('phase:completed', { 
        phase, 
        totalProcessed,
        stats: {
          orders: this.stats.totalOrders,
          lineItems: this.stats.totalLineItems
        },
        syncSessionId: this.syncSessionId
      });

      logger.info(`✅ Recent data sync completed: ${totalProcessed} orders processed`);

    } catch (error) {
      this.emit('phase:error', { phase, error: error.message, syncSessionId: this.syncSessionId });
      throw error;
    }
  }

  /**
   * Sync historical data in chunks
   */
  async syncHistoricalData(startDate = '2022-01-01', chunkDays = 7) {
    const phase = 'historical';
    
    // Calculate end date (30 days ago to avoid overlap with recent data)
    const endDate = new Date();
    endDate.setDate(endDate.getDate() - 30);

    this.emit('phase:started', { 
      phase, 
      description: `Syncing historical data (${startDate} to ${endDate.toISOString().split('T')[0]})`,
      syncSessionId: this.syncSessionId
    });

    try {
      const dateRanges = squareApi.generateDateRanges(
        startDate,
        endDate.toISOString(),
        chunkDays
      );

      logger.info(`Processing ${dateRanges.length} historical date ranges (${chunkDays}-day chunks)`);

      for (let i = 0; i < dateRanges.length; i++) {
        if (!this.isRunning) {
          throw new Error('Sync was cancelled');
        }

        const range = dateRanges[i];
        const progress = Math.round(((i + 1) / dateRanges.length) * 100);

        this.emit('chunk:started', {
          phase,
          chunk: i + 1,
          total: dateRanges.length,
          range: range.label,
          progress,
          syncSessionId: this.syncSessionId
        });

        logger.info(`Processing chunk ${i + 1}/${dateRanges.length}: ${range.label}`);

        let chunkOrderCount = 0;
        for await (const batch of squareApi.getOrdersInDateRange(range.start, range.end)) {
          if (!this.isRunning) {
            throw new Error('Sync was cancelled');
          }

          const counts = await this.db.processBatch(batch.orders, this.syncSessionId);
          
          this.stats.totalOrders += counts.orders;
          this.stats.totalLineItems += counts.lineItems;
          this.stats.totalTaxes += counts.taxes;
          this.stats.totalDiscounts += counts.discounts;
          this.stats.totalFulfillments += counts.fulfillments;
          this.stats.errors += counts.errors;

          chunkOrderCount += batch.orders.length;

          this.emit('batch:processed', {
            phase,
            chunk: i + 1,
            batchSize: batch.orders.length,
            chunkTotal: chunkOrderCount,
            counts,
            syncSessionId: this.syncSessionId
          });
        }

        this.emit('chunk:completed', {
          phase,
          chunk: i + 1,
          total: dateRanges.length,
          range: range.label,
          orderCount: chunkOrderCount,
          progress,
          syncSessionId: this.syncSessionId
        });

        logger.info(`✅ Chunk ${i + 1} completed: ${chunkOrderCount} orders`);
      }

      this.emit('phase:completed', { 
        phase,
        totalChunks: dateRanges.length,
        stats: {
          orders: this.stats.totalOrders,
          lineItems: this.stats.totalLineItems
        },
        syncSessionId: this.syncSessionId
      });

      logger.info(`✅ Historical data sync completed: ${dateRanges.length} chunks processed`);

    } catch (error) {
      this.emit('phase:error', { phase, error: error.message, syncSessionId: this.syncSessionId });
      throw error;
    }
  }

  /**
   * Get current sync status
   */
  getStatus() {
    return {
      isRunning: this.isRunning,
      currentJob: this.currentJob,
      syncSessionId: this.syncSessionId,
      stats: this.stats,
      uptime: this.stats.startTime ? new Date() - this.stats.startTime : 0
    };
  }

  /**
   * Get database statistics
   */
  async getDbStats() {
    try {
      return await this.db.getSyncStats();
    } catch (error) {
      logger.error('Failed to get database stats:', error);
      throw error;
    }
  }
}

module.exports = SyncManager;