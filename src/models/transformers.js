/**
 * Data transformation utilities for Square API to database mapping
 */

/**
 * Deep convert BigInt to Number in any object
 * Recursively processes nested objects and arrays
 */
function deepConvertBigInt(obj) {
  if (obj === null || obj === undefined) {
    return obj;
  }
  
  if (typeof obj === 'bigint') {
    return Number(obj);
  }
  
  if (Array.isArray(obj)) {
    return obj.map(item => deepConvertBigInt(item));
  }
  
  if (typeof obj === 'object') {
    const result = {};
    for (const [key, value] of Object.entries(obj)) {
      result[key] = deepConvertBigInt(value);
    }
    return result;
  }
  
  return obj;
}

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

/**
 * Transform Square Order object to database schema
 */
function transformOrder(order) {
  // Square SDK v43 returns camelCase fields
  const transformed = {
    id: order.id,
    location_id: order.locationId, // Changed from location_id to locationId
    reference_id: order.referenceId || null,
    customer_id: order.customerId || null,
    source_name: order.source?.name || null,
    state: order.state,
    version: order.version ? Number(order.version) : null, // Convert potential BigInt
    ticket_name: order.ticketName || null,
    
    // Money amounts (now in camelCase from Square v43) - Convert BigInt to Number
    total_money_amount: bigIntToNumber(order.totalMoney?.amount),
    total_tax_money_amount: bigIntToNumber(order.totalTaxMoney?.amount),
    total_discount_money_amount: bigIntToNumber(order.totalDiscountMoney?.amount),
    total_tip_money_amount: bigIntToNumber(order.totalTipMoney?.amount),
    total_service_charge_money_amount: bigIntToNumber(order.totalServiceChargeMoney?.amount),
    net_amount_due_money_amount: bigIntToNumber(order.netAmountDueMoney?.amount),
    currency: order.totalMoney?.currency || 'USD',
    
    // Timestamps (now in camelCase)
    created_at: order.createdAt,
    updated_at: order.updatedAt || null,
    closed_at: order.closedAt || null,
    
    // Metadata - deep convert any BigInt values
    metadata: order.metadata ? deepConvertBigInt(order.metadata) : null,
    
    // Audit fields
    synced_at: new Date().toISOString(),
    created_local: new Date().toISOString(),
    updated_local: new Date().toISOString()
  };
  
  // Final safety check - deep convert the entire object
  return deepConvertBigInt(transformed);
}

/**
 * Transform Square LineItem object to database schema
 */
function transformLineItem(lineItem, orderId) {
  // Square SDK v43 returns camelCase fields
  const transformed = {
    uid: lineItem.uid,
    order_id: orderId,
    name: lineItem.name || null,
    catalog_object_id: lineItem.catalogObjectId || null, // Changed to camelCase
    catalog_version: lineItem.catalogVersion ? Number(lineItem.catalogVersion) : null, // Convert potential BigInt
    variation_name: lineItem.variationName || null, // Changed to camelCase
    item_type: lineItem.itemType || 'ITEM', // Changed to camelCase
    
    // Quantity
    quantity: parseFloat(lineItem.quantity || 1),
    quantity_unit_type: lineItem.quantityUnit?.type || null, // Changed to camelCase
    quantity_precision: lineItem.quantityUnit?.precision || null,
    
    // Money amounts (now in camelCase) - Convert BigInt to Number
    base_price_money_amount: bigIntToNumber(lineItem.basePriceMoney?.amount),
    variation_total_price_money_amount: bigIntToNumber(lineItem.variationTotalPriceMoney?.amount),
    gross_sales_money_amount: bigIntToNumber(lineItem.grossSalesMoney?.amount),
    total_tax_money_amount: bigIntToNumber(lineItem.totalTaxMoney?.amount),
    total_discount_money_amount: bigIntToNumber(lineItem.totalDiscountMoney?.amount),
    total_service_charge_money_amount: bigIntToNumber(lineItem.totalServiceChargeMoney?.amount),
    total_money_amount: bigIntToNumber(lineItem.totalMoney?.amount),
    currency: lineItem.totalMoney?.currency || 'USD',
    
    // Additional data - deep convert any BigInt values
    note: lineItem.note || null,
    metadata: lineItem.metadata ? deepConvertBigInt(lineItem.metadata) : null,
    catalog_token: null, // Will be mapped separately if needed
    
    // Audit fields
    created_local: new Date().toISOString(),
    updated_local: new Date().toISOString()
  };
  
  // Final safety check - deep convert the entire object
  return deepConvertBigInt(transformed);
}

/**
 * Validate order data before transformation
 */
function validateOrder(order) {
  const errors = [];
  
  if (!order.id) {
    errors.push('Order ID is required');
  }
  
  // Updated to check camelCase field
  if (!order.locationId) {
    errors.push('Location ID is required');
  }
  
  if (!order.state) {
    errors.push('Order state is required');
  }
  
  // Updated to check camelCase field
  if (!order.createdAt) {
    errors.push('Created timestamp is required');
  }
  
  return {
    isValid: errors.length === 0,
    errors
  };
}

module.exports = {
  transformOrder,
  transformLineItem,
  validateOrder,
  deepConvertBigInt
};