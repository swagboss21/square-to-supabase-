const { createClient } = require('@supabase/supabase-js');
const logger = require('../utils/logger');
const { transformOrder, transformLineItem, deepConvertBigInt } = require('../models/transformers');

/**
 * Convert BigInt to Number safely
 * Square SDK v43 returns amounts as BigInt
 */
function bigIntToNumber(value) {
  if (typeof value === 'bigint') {
    return Number(value);
  }
  return value || 0;
}

class DatabaseService {
  constructor() {
    this.supabase = createClient(
      process.env.SUPABASE_URL,
      process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_ANON_KEY,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        },
        db: {
          schema: 'public'
        }
      }
    );
  }

  /**
   * Test database connection
   */
  async testConnection() {
    try {
      logger.info('Testing Supabase connection...');
      
      const { data, error } = await this.supabase
        .from('orders')
        .select('count', { count: 'exact', head: true });

      if (error) {
        throw error;
      }

      logger.info('✅ Supabase connected successfully');
      return { success: true, count: data };

    } catch (error) {
      logger.error('Supabase connection failed:', error);
      throw new Error(`Database connection failed: ${error.message}`);
    }
  }

  /**
   * Check if tables exist and have correct schema
   */
  async verifySchema() {
    try {
      const requiredTables = ['orders', 'line_items', 'order_taxes', 'order_discounts', 'fulfillments'];
      const results = {};

      for (const table of requiredTables) {
        try {
          const { data, error } = await this.supabase
            .from(table)
            .select('*')
            .limit(1);

          results[table] = {
            exists: !error,
            error: error?.message
          };

        } catch (err) {
          results[table] = {
            exists: false,
            error: err.message
          };
        }
      }

      logger.info('Schema verification completed:', results);
      return results;

    } catch (error) {
      logger.error('Schema verification failed:', error);
      throw error;
    }
  }

  /**
   * Get existing order IDs in bulk to avoid individual lookups
   */
  async getExistingOrderIds(orderIds) {
    try {
      const { data, error } = await this.supabase
        .from('orders')
        .select('id')
        .in('id', orderIds);
      
      if (error) {
        logger.error('Failed to get existing order IDs:', error);
        return new Set();
      }
      
      return new Set(data.map(row => row.id));
    } catch (error) {
      logger.error('Error getting existing order IDs:', error);
      return new Set();
    }
  }

  /**
   * Quick logging for skipped orders (minimal processing)
   */
  async logOrderSyncQuick(order, syncSessionId, wasSkipped) {
    try {
      const squareLineItemsCount = order.lineItems ? order.lineItems.length : 0;
      const squareState = order.state;
      const squareTotalAmount = order.totalMoney ? bigIntToNumber(order.totalMoney.amount) : 0;
      
      // For skipped orders, we don't need to check stored count - we know it exists
      const { error } = await this.supabase
        .from('order_sync_log')
        .upsert({
          order_id: order.id,
          square_line_items_count: squareLineItemsCount,
          square_state: squareState,
          square_total_amount: squareTotalAmount,
          stored_line_items_count: -1, // Flag to indicate we didn't check
          has_issue: false, // Assume no issue for existing orders
          issue_type: null,
          issue_reason: 'Order already exists - skipped processing',
          sync_session_id: syncSessionId,
          was_skipped: wasSkipped,
          square_order_data: null, // Don't store full data for skipped orders
          synced_at: new Date().toISOString()
        }, {
          onConflict: 'order_id'
        });
      
      if (error) {
        logger.error('Failed to log skipped order:', error);
      }
      
    } catch (error) {
      logger.error('Error in logOrderSyncQuick:', error);
    }
  }

  /**
   * Get existing order IDs from a batch in one query
   * This prevents N individual database calls
   */
  async getExistingOrderIds(orderIds) {
    try {
      const { data, error } = await this.supabase
        .from('orders')
        .select('id')
        .in('id', orderIds);

      if (error) {
        logger.error('Failed to get existing order IDs:', error);
        return new Set(); // Return empty set on error
      }

      return new Set(data.map(row => row.id));
    } catch (error) {
      logger.error('Error checking existing orders:', error);
      return new Set();
    }
  }

  /**
   * Fast filter orders - separates new from existing orders
   */
  async filterNewOrders(orders) {
    if (orders.length === 0) return { newOrders: [], existingOrderIds: new Set() };

    const orderIds = orders.map(order => order.id);
    const existingOrderIds = await this.getExistingOrderIds(orderIds);
    
    const newOrders = orders.filter(order => !existingOrderIds.has(order.id));
    
    logger.info(`Batch filter results: ${newOrders.length} new orders, ${existingOrderIds.size} existing orders (skipped)`);
    
    return { newOrders, existingOrderIds };
  }

  /**
   * Log order sync details - called for EVERY order during sync
   */
  async logOrderSync(order, syncSessionId, wasSkipped = false) {
    try {
      const squareLineItemsCount = order.lineItems ? order.lineItems.length : 0;
      const squareState = order.state;
      const squareTotalAmount = order.totalMoney ? bigIntToNumber(order.totalMoney.amount) : 0;
      
      // Count what we actually stored in database
      const { count: storedLineItemsCount } = await this.supabase
        .from('line_items')
        .select('*', { count: 'exact', head: true })
        .eq('order_id', order.id);
      
      // Determine if there's an issue and classify it
      let hasIssue = false;
      let issueType = null;
      let issueReason = null;
      
      if (squareState === 'CANCELED' && squareLineItemsCount === 0) {
        hasIssue = true;
        issueType = 'CANCELED_EMPTY';
        issueReason = 'Order was canceled before line items were added';
      } else if (squareState === 'OPEN' && squareLineItemsCount === 0) {
        hasIssue = true;
        issueType = 'OPEN_EMPTY';
        issueReason = 'Open order with no line items yet';
      } else if (squareState === 'COMPLETED' && squareLineItemsCount === 0 && squareTotalAmount > 0) {
        hasIssue = true;
        issueType = 'NO_LINE_ITEMS';
        issueReason = `Completed order with ${(squareTotalAmount/100).toFixed(2)} total but no line items from Square API`;
      } else if (squareLineItemsCount > 0 && (storedLineItemsCount || 0) === 0) {
        hasIssue = true;
        issueType = 'SYNC_ERROR';
        issueReason = `Square API returned ${squareLineItemsCount} line items but none were stored in database`;
      } else if (squareLineItemsCount !== (storedLineItemsCount || 0)) {
        hasIssue = true;
        issueType = 'PARTIAL_SYNC';
        issueReason = `Square API returned ${squareLineItemsCount} line items but only ${storedLineItemsCount || 0} were stored`;
      }
      
      // Store the log entry (upsert to handle re-syncs)
      const { error } = await this.supabase
        .from('order_sync_log')
        .upsert({
          order_id: order.id,
          square_line_items_count: squareLineItemsCount,
          square_state: squareState,
          square_total_amount: squareTotalAmount,
          stored_line_items_count: storedLineItemsCount || 0,
          has_issue: hasIssue,
          issue_type: issueType,
          issue_reason: issueReason,
          sync_session_id: syncSessionId,
          was_skipped: wasSkipped,
          square_order_data: order, // Store full Square data for debugging
          synced_at: new Date().toISOString()
        }, {
          onConflict: 'order_id'
        });
      
      if (error) {
        logger.error('Failed to log order sync:', error);
      } else if (hasIssue && !wasSkipped) {
        logger.warn(`Order issue detected: ${order.id} - ${issueReason}`);
      }
      
    } catch (error) {
      logger.error('Error in logOrderSync:', error);
    }
  }

  /**
   * Deduplicate items by UID to prevent "ON CONFLICT DO UPDATE" errors
   */
  deduplicateByUid(items) {
    const seen = new Set();
    const deduplicated = [];
    
    for (const item of items) {
      if (!seen.has(item.uid)) {
        seen.add(item.uid);
        deduplicated.push(item);
      } else {
        logger.debug(`Duplicate UID found and skipped: ${item.uid}`);
      }
    }
    
    return deduplicated;
  }

  /**
   * Fast batch processing with efficient skipping
   */
  async processBatch(orders, syncSessionId) {
    const startTime = Date.now();
    
    // STEP 1: Bulk check which orders already exist (FAST!)
    const orderIds = orders.map(order => order.id);
    const existingOrderIds = await this.getExistingOrderIds(orderIds);
    
    logger.info(`Batch check: ${existingOrderIds.size}/${orders.length} orders already exist`);
    
    // STEP 2: Separate new orders from existing ones
    const newOrders = [];
    let skippedCount = 0;
    
    for (const order of orders) {
      if (existingOrderIds.has(order.id)) {
        // FAST SKIP: Only log, don't process
        await this.logOrderSyncQuick(order, syncSessionId, true);
        skippedCount++;
      } else {
        newOrders.push(order);
      }
    }
    
    logger.info(`Fast skip: ${skippedCount} orders, processing ${newOrders.length} new orders`);
    
    // STEP 3: Only process truly new orders
    if (newOrders.length === 0) {
      return {
        orders: 0,
        lineItems: 0,
        taxes: 0,
        discounts: 0,
        fulfillments: 0,
        errors: 0,
        skipped: skippedCount,
        processingTime: Date.now() - startTime
      };
    }
    
    // STEP 4: Process only new orders (same as before but only for new ones)
    const batch = {
      orders: [],
      lineItems: [],
      taxes: [],
      discounts: [],
      fulfillments: []
    };

    // Transform orders and extract related data
    for (const order of newOrders) {
      // Deep convert the entire order to handle any nested BigInt values
      const safeOrder = deepConvertBigInt(order);
      const transformedOrder = transformOrder(safeOrder);
      
      batch.orders.push(transformedOrder);

      // Extract line items
      if (safeOrder.lineItems) {
        for (const lineItem of safeOrder.lineItems) {
          batch.lineItems.push(transformLineItem(lineItem, safeOrder.id));
        }
      }

      // Extract taxes with deep conversion
      if (safeOrder.taxes) {
        for (const tax of safeOrder.taxes) {
          batch.taxes.push(deepConvertBigInt({
            uid: tax.uid,
            order_id: safeOrder.id,
            name: tax.name || null,
            type: tax.type || null,
            percentage: tax.percentage ? parseFloat(tax.percentage) : null,
            scope: tax.scope || null,
            catalog_object_id: tax.catalogObjectId || null,
            applied_money_amount: bigIntToNumber(tax.appliedMoney?.amount),
            currency: tax.appliedMoney?.currency || 'USD',
            auto_applied: tax.autoApplied || false,
            metadata: tax.metadata || null,
            created_local: new Date().toISOString()
          }));
        }
      }

      // Extract discounts with deep conversion
      if (safeOrder.discounts) {
        for (const discount of safeOrder.discounts) {
          batch.discounts.push(deepConvertBigInt({
            uid: discount.uid,
            order_id: safeOrder.id,
            name: discount.name || null,
            type: discount.type || null,
            percentage: discount.percentage ? parseFloat(discount.percentage) : null,
            scope: discount.scope || null,
            catalog_object_id: discount.catalogObjectId || null,
            amount_money_amount: bigIntToNumber(discount.amountMoney?.amount),
            applied_money_amount: bigIntToNumber(discount.appliedMoney?.amount),
            currency: discount.appliedMoney?.currency || 'USD',
            metadata: discount.metadata || null,
            created_local: new Date().toISOString()
          }));
        }
      }

      // Extract fulfillments with deep conversion
      if (safeOrder.fulfillments) {
        for (const fulfillment of safeOrder.fulfillments) {
          batch.fulfillments.push(deepConvertBigInt({
            uid: fulfillment.uid,
            order_id: safeOrder.id,
            type: fulfillment.type || null,
            state: fulfillment.state || null,
            
            // Recipient details
            recipient_display_name: fulfillment.pickupDetails?.recipient?.displayName || null,
            recipient_email: fulfillment.pickupDetails?.recipient?.emailAddress || null,
            recipient_phone: fulfillment.pickupDetails?.recipient?.phoneNumber || null,
            
            // Timing
            placed_at: fulfillment.pickupDetails?.placedAt || null,
            pickup_at: fulfillment.pickupDetails?.pickupAt || null,
            completed_at: fulfillment.pickupDetails?.pickedUpAt || null,
            canceled_at: fulfillment.pickupDetails?.canceledAt || null,
            
            // Additional details as JSONB
            pickup_details: fulfillment.pickupDetails || null,
            delivery_details: fulfillment.deliveryDetails || null,
            shipment_details: fulfillment.shipmentDetails || null,
            
            metadata: fulfillment.metadata || null,
            created_local: new Date().toISOString()
          }));
        }
      }
      
      // Log sync details for new orders only
      await this.logOrderSync(safeOrder, syncSessionId, false);
    }

    // Deduplicate items to prevent ON CONFLICT errors
    batch.lineItems = this.deduplicateByUid(batch.lineItems);
    batch.taxes = this.deduplicateByUid(batch.taxes);
    batch.discounts = this.deduplicateByUid(batch.discounts);
    batch.fulfillments = this.deduplicateByUid(batch.fulfillments);

    try {
      // Insert only new data
      const { data, error } = await this.supabase
        .from('orders')
        .insert(batch.orders); // Use INSERT instead of UPSERT since we know they're new

      if (error) {
        logger.error('Orders insert failed:', error);
        throw error;
      }

      // Insert line items if any
      if (batch.lineItems.length > 0) {
        const { error: lineItemsError } = await this.supabase
          .from('line_items')
          .insert(batch.lineItems); // Use INSERT for better performance

        if (lineItemsError) {
          logger.error('Line items insert failed:', lineItemsError);
        }
      }

      // Insert taxes if any
      if (batch.taxes.length > 0) {
        const { error: taxesError } = await this.supabase
          .from('order_taxes')
          .insert(batch.taxes);

        if (taxesError) {
          logger.error('Taxes insert failed:', taxesError);
        }
      }

      // Insert discounts if any
      if (batch.discounts.length > 0) {
        const { error: discountsError } = await this.supabase
          .from('order_discounts')
          .insert(batch.discounts);

        if (discountsError) {
          logger.error('Discounts insert failed:', discountsError);
        }
      }

      // Insert fulfillments if any
      if (batch.fulfillments.length > 0) {
        const { error: fulfillmentsError } = await this.supabase
          .from('fulfillments')
          .insert(batch.fulfillments);

        if (fulfillmentsError) {
          logger.error('Fulfillments insert failed:', fulfillmentsError);
        }
      }

      const counts = {
        orders: batch.orders.length,
        lineItems: batch.lineItems.length,
        taxes: batch.taxes.length,
        discounts: batch.discounts.length,
        fulfillments: batch.fulfillments.length,
        errors: 0,
        skipped: skippedCount,
        processingTime: Date.now() - startTime
      };

      logger.info('Optimized batch processing completed:', counts);
      return counts;

    } catch (error) {
      logger.error('Batch processing failed:', error);
      throw error;
    }
  }

  /**
   * Get sync statistics
   */
  async getSyncStats() {
    try {
      const tables = ['orders', 'line_items', 'order_taxes', 'order_discounts', 'fulfillments'];
      const stats = {};

      for (const table of tables) {
        const { count, error } = await this.supabase
          .from(table)
          .select('*', { count: 'exact', head: true });

        stats[table] = error ? 0 : count;
      }

      return stats;

    } catch (error) {
      logger.error('Failed to get sync stats:', error);
      throw error;
    }
  }
}

// Test connections function
async function testConnections() {
  const db = new DatabaseService();
  
  try {
    await db.testConnection();
    const schema = await db.verifySchema();
    
    const missingTables = Object.entries(schema)
      .filter(([table, result]) => !result.exists)
      .map(([table]) => table);

    if (missingTables.length > 0) {
      logger.warn('Missing tables detected:', missingTables);
      logger.info('Please ensure all required tables are created in your Supabase database');
    }

    return { success: true, schema };

  } catch (error) {
    logger.error('Connection test failed:', error);
    throw error;
  }
}

module.exports = { DatabaseService, testConnections };