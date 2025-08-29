// Debug script to find where BigInt values are coming from
const { SquareClient, SquareEnvironment } = require('square');
const tokenStorage = require('./src/services/token-storage');
const authRoutes = require('./src/routes/auth');

async function debugBigIntIssue() {
  try {
    console.log('=== Debugging BigInt Issue ===\n');
    
    // Get the token
    const accessToken = await authRoutes.getDefaultToken();
    if (!accessToken) {
      console.error('No OAuth token available');
      return;
    }
    
    // Create client
    const client = new SquareClient({
      token: accessToken,
      environment: SquareEnvironment.Production
    });
    
    // Get location
    console.log('1. Getting location...');
    const locationsResponse = await client.locations.list();
    const locationId = locationsResponse.locations[0].id;
    console.log('   Location ID:', locationId);
    
    // Search for a recent order
    console.log('\n2. Searching for recent orders...');
    const endDate = new Date();
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 1);
    
    const searchRequest = {
      locationIds: [locationId],
      query: {
        filter: {
          dateTimeFilter: {
            createdAt: {
              startAt: startDate.toISOString(),
              endAt: endDate.toISOString()
            }
          }
        }
      },
      limit: 1
    };
    
    const ordersResponse = await client.orders.search(searchRequest);
    
    if (!ordersResponse.orders || ordersResponse.orders.length === 0) {
      console.log('   No orders found in the last day');
      return;
    }
    
    const order = ordersResponse.orders[0];
    console.log('   Found order:', order.id);
    
    // Check for BigInt values
    console.log('\n3. Checking for BigInt values in order...');
    
    function findBigInts(obj, path = '') {
      if (obj === null || obj === undefined) return;
      
      if (typeof obj === 'bigint') {
        console.log(`   ❌ Found BigInt at ${path}: ${obj}n`);
        return;
      }
      
      if (Array.isArray(obj)) {
        obj.forEach((item, index) => {
          findBigInts(item, `${path}[${index}]`);
        });
      } else if (typeof obj === 'object') {
        Object.entries(obj).forEach(([key, value]) => {
          findBigInts(value, path ? `${path}.${key}` : key);
        });
      }
    }
    
    findBigInts(order);
    
    // Test transformation
    console.log('\n4. Testing transformation...');
    const { transformOrder } = require('./src/models/transformers');
    
    try {
      const transformed = transformOrder(order);
      console.log('   ✅ Order transformation successful');
      
      // Check transformed object for BigInts
      console.log('\n5. Checking transformed order for BigInts...');
      findBigInts(transformed);
      
      // Try to serialize
      console.log('\n6. Testing JSON serialization...');
      JSON.stringify(transformed);
      console.log('   ✅ Transformed order serializes successfully');
      
    } catch (error) {
      console.error('   ❌ Transformation/serialization error:', error.message);
    }
    
    // Check line items
    if (order.lineItems && order.lineItems.length > 0) {
      console.log('\n7. Checking line items...');
      const { transformLineItem } = require('./src/models/transformers');
      
      order.lineItems.forEach((item, index) => {
        console.log(`   Line item ${index}:`);
        findBigInts(item, `lineItems[${index}]`);
        
        try {
          const transformedItem = transformLineItem(item, order.id);
          JSON.stringify(transformedItem);
          console.log('     ✅ Transforms and serializes OK');
        } catch (error) {
          console.error('     ❌ Error:', error.message);
        }
      });
    }
    
  } catch (error) {
    console.error('Error:', error);
  }
}

// Run the debug
debugBigIntIssue();