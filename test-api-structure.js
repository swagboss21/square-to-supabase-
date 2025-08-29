const { SquareClient, SquareEnvironment } = require('square');

console.log('=== Square SDK v43 API Structure Test ===\n');

try {
  // Create client with token
  const client = new SquareClient({
    token: 'test-token',
    environment: SquareEnvironment.Production  
  });
  
  console.log('Client created successfully');
  
  // Get all non-private properties
  const allProps = Object.keys(client).filter(k => !k.startsWith('_')).sort();
  console.log('\nAll client properties:');
  allProps.forEach(prop => {
    console.log(`  ${prop}: ${typeof client[prop]}`);
  });
  
  // Check if we have the APIs we need
  console.log('\nChecking required APIs:');
  console.log('- locations?', !!client.locations);
  console.log('- orders?', !!client.orders);
  console.log('- oAuth?', !!client.oAuth);
  console.log('- catalog?', !!client.catalog);
  
  // If locations exists, check its methods
  if (client.locations) {
    console.log('\nlocations API methods:');
    const methods = Object.getOwnPropertyNames(Object.getPrototypeOf(client.locations))
      .filter(m => typeof client.locations[m] === 'function');
    console.log(methods);
  }
  
} catch (error) {
  console.error('Error:', error.message);
  console.error(error.stack);
}