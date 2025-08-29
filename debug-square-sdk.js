// Debug script to test Square SDK v43 client initialization
const { SquareClient, SquareEnvironment } = require('square');

console.log('Testing Square SDK v43...\n');

// Check what's exported
console.log('SquareClient type:', typeof SquareClient);
console.log('SquareEnvironment:', SquareEnvironment);

// Try to create a client
try {
  const client = new SquareClient({
    token: 'test-token',
    environment: SquareEnvironment.Production
  });
  
  console.log('\n✓ Client created successfully');
  console.log('Client type:', typeof client);
  console.log('Client constructor:', client.constructor.name);
  
  // Check for APIs
  const apis = Object.keys(client).filter(k => !k.startsWith('_'));
  console.log('\nAvailable properties:', apis);
  
  // Check specific APIs
  console.log('\nAPI checks:');
  console.log('- locations:', typeof client.locations);
  console.log('- orders:', typeof client.orders);
  console.log('- oAuth:', typeof client.oAuth);
  console.log('- catalog:', typeof client.catalog);
  
  // Try to access the locations API
  if (client.locations) {
    console.log('\n✓ locations API is available');
    console.log('  Methods:', Object.getOwnPropertyNames(Object.getPrototypeOf(client.locations)));
  }
  
} catch (error) {
  console.error('❌ Error creating client:', error.message);
  console.error('Stack:', error.stack);
}