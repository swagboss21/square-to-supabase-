// Test script to verify Square order sync is working
const axios = require('axios');

const API_BASE = 'http://localhost:3001/api/v1';

async function testSync() {
  try {
    console.log('=== Square Data Sync Test ===\n');
    
    // 1. Check health
    console.log('1. Checking API health...');
    const health = await axios.get(`${API_BASE}/health`);
    console.log('   Health Status:', health.data.status);
    console.log('   Square:', health.data.services.square.status);
    console.log('   Database:', health.data.services.database.status);
    
    if (health.data.services.square.status !== 'healthy') {
      console.error('\n❌ Square API is not healthy. Exiting.');
      return;
    }
    
    // 2. Start a minimal sync
    console.log('\n2. Starting sync for last 1 day...');
    const syncStart = await axios.post(`${API_BASE}/sync/start`, {
      skipHistorical: true,
      recentDays: 1
    });
    console.log('   Sync ID:', syncStart.data.syncId);
    console.log('   Status:', syncStart.data.status);
    
    // 3. Wait and check status
    console.log('\n3. Waiting for sync to process...');
    await new Promise(resolve => setTimeout(resolve, 5000));
    
    const syncStatus = await axios.get(`${API_BASE}/sync/status`);
    console.log('   Is Running:', syncStatus.data.isRunning);
    console.log('   Orders Synced:', syncStatus.data.stats.totalOrders);
    console.log('   Line Items:', syncStatus.data.stats.totalLineItems);
    console.log('   Errors:', syncStatus.data.stats.errors);
    
    // 4. Check database stats
    console.log('\n4. Checking database stats...');
    const stats = await axios.get(`${API_BASE}/stats`);
    console.log('   Orders in DB:', stats.data.stats.orders);
    console.log('   Line Items in DB:', stats.data.stats.line_items);
    console.log('   Taxes in DB:', stats.data.stats.order_taxes);
    console.log('   Discounts in DB:', stats.data.stats.order_discounts);
    
    console.log('\n✅ Test completed!');
    
  } catch (error) {
    console.error('\n❌ Error during test:', error.response?.data || error.message);
    if (error.response?.data?.details) {
      console.error('   Details:', error.response.data.details);
    }
  }
}

// Run the test
testSync();