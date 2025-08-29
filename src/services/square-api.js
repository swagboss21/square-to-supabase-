const { SquareClient, SquareEnvironment } = require('square');
const logger = require('../utils/logger');
const { retryWithBackoff } = require('../utils/retry');

class SquareAPIService {
  constructor() {
    this.environment = process.env.SQUARE_ENVIRONMENT === 'production' 
      ? SquareEnvironment.Production 
      : SquareEnvironment.Sandbox;
    
    // Initialize client with fallback token
    this.initializeClient(process.env.SQUARE_ACCESS_TOKEN || 'temp');
    
    this.locationId = process.env.SQUARE_LOCATION_ID;
    this.batchSize = parseInt(process.env.SYNC_BATCH_SIZE) || 100;
    this.delayMs = parseInt(process.env.SYNC_DELAY_MS) || 1000;
  }

  /**
   * Initialize Square client with proper API access
   */
  initializeClient(accessToken) {
    this.client = new SquareClient({
      token: accessToken,
      environment: this.environment
    });
  }

  /**
   * Update client with OAuth token
   */
  setAccessToken(accessToken) {
    this.initializeClient(accessToken);
    logger.info('Square client updated with OAuth token');
  }

  /**
   * Get client with specific token (for OAuth)
   */
  getClientWithToken(accessToken) {
    const client = new SquareClient({
      token: accessToken,
      environment: this.environment
    });
    
    return client;
  }

  /**
   * Test connection to Square API using OAuth tokens
   */
  async testConnection(accessToken = null) {
    try {
      logger.info('Testing Square API connection...');
      
      // Get token if not provided
      if (!accessToken) {
        const authRoutes = require('../routes/auth');
        accessToken = await authRoutes.getDefaultToken();
        
        if (!accessToken) {
          throw new Error('No valid OAuth token available. Please authenticate first.');
        }
      }
      
      logger.debug('Using token for connection test', { 
        tokenLength: accessToken?.length,
        tokenPrefix: accessToken?.substring(0, 10) + '...'
      });
      
      // Create client with the OAuth token
      const client = this.getClientWithToken(accessToken);
      
      // Use the new SDK v43 API call pattern
      const response = await retryWithBackoff(
        () => client.locations.list(),
        { maxRetries: 3 }
      );
      
      const locations = response.locations || [];
      logger.info(`✅ Square API connected - Found ${locations.length} locations`);
      
      // If no location ID is set, use the first location
      if (!this.locationId && locations.length > 0) {
        this.locationId = locations[0].id;
        logger.info(`Using location: ${locations[0].name} (${this.locationId})`);
      }
      
      // Update this instance with the valid token
      this.setAccessToken(accessToken);
      
      return {
        success: true,
        locations: locations.map(loc => ({
          id: loc.id,
          name: loc.name,
          status: loc.status,
          timezone: loc.timezone
        })),
        tokenSource: 'oauth'
      };
      
    } catch (error) {
      logger.error('Square API connection failed:', {
        message: error.message,
        statusCode: error.statusCode,
        errors: error.errors,
        stack: error.stack
      });
      
      // Check if it's an authentication error
      if (error.statusCode === 401 || (error.errors && error.errors[0]?.code === 'UNAUTHORIZED')) {
        throw new Error('Authentication failed. Please re-authenticate with Square OAuth.');
      }
      
      throw new Error(`Square API connection failed: ${error.message}`);
    }
  }

  /**
   * Search orders by date range using OAuth token
   */
  async searchOrders(startDate, endDate, cursor = null, accessToken = null) {
    try {
      // Get token if not provided
      if (!accessToken) {
        const authRoutes = require('../routes/auth');
        accessToken = await authRoutes.getDefaultToken();
        
        if (!accessToken) {
          throw new Error('No valid OAuth token available for orders search');
        }
      }
      
      // Create client with the OAuth token
      const client = this.getClientWithToken(accessToken);
      
      const searchRequest = {
        locationIds: [this.locationId],
        query: {
          filter: {
            dateTimeFilter: {
              createdAt: {
                startAt: startDate,
                endAt: endDate
              }
            }
          }
        },
        limit: this.batchSize
      };

      if (cursor) {
        searchRequest.cursor = cursor;
      }

      logger.debug(`Searching orders: ${startDate} to ${endDate}`, { 
        cursor,
        locationId: this.locationId 
      });

      const response = await retryWithBackoff(
        () => client.orders.search(searchRequest),
        { maxRetries: 3 }
      );

      const orders = response.orders || [];
      const nextCursor = response.cursor;

      logger.debug(`Found ${orders.length} orders`, { 
        hasMore: !!nextCursor,
        totalReturned: orders.length 
      });

      return {
        orders,
        cursor: nextCursor,
        hasMore: !!nextCursor
      };

    } catch (error) {
      logger.error('Failed to search orders:', { 
        error: error.message, 
        startDate, 
        endDate,
        statusCode: error.statusCode 
      });
      
      // Handle authentication errors
      if (error.statusCode === 401 || (error.errors && error.errors[0]?.code === 'UNAUTHORIZED')) {
        throw new Error('Authentication failed during orders search. Please re-authenticate.');
      }
      
      throw error;
    }
  }

  /**
   * Get orders in date range with pagination
   */
  async* getOrdersInDateRange(startDate, endDate) {
    let cursor = null;
    let pageCount = 0;
    
    do {
      try {
        pageCount++;
        logger.info(`Fetching orders page ${pageCount}...`);
        
        const result = await this.searchOrders(startDate, endDate, cursor);
        
        if (result.orders.length > 0) {
          yield {
            orders: result.orders,
            page: pageCount,
            hasMore: result.hasMore
          };
        }
        
        cursor = result.cursor;
        
        // Rate limiting delay
        if (cursor && this.delayMs > 0) {
          await new Promise(resolve => setTimeout(resolve, this.delayMs));
        }
        
      } catch (error) {
        logger.error(`Error fetching orders page ${pageCount}:`, error);
        throw error;
      }
    } while (cursor);
  }

  /**
   * Generate date ranges for historical sync
   */
  generateDateRanges(startDate, endDate, chunkDays = 7) {
    const ranges = [];
    const start = new Date(startDate);
    const end = new Date(endDate);
    
    let current = new Date(start);
    
    while (current < end) {
      const rangeEnd = new Date(current);
      rangeEnd.setDate(rangeEnd.getDate() + chunkDays);
      
      if (rangeEnd > end) {
        rangeEnd.setTime(end.getTime());
      }
      
      ranges.push({
        start: current.toISOString(),
        end: rangeEnd.toISOString(),
        label: `${current.toISOString().split('T')[0]} to ${rangeEnd.toISOString().split('T')[0]}`
      });
      
      current = new Date(rangeEnd);
      current.setDate(current.getDate() + 1);
    }
    
    return ranges;
  }

  /**
   * Get API usage statistics
   */
  getApiStats() {
    return {
      environment: process.env.SQUARE_ENVIRONMENT,
      locationId: this.locationId,
      batchSize: this.batchSize,
      delayMs: this.delayMs
    };
  }
}

module.exports = new SquareAPIService();