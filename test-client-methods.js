// Quick test of Square SDK v43 patterns
const { SquareClient, SquareEnvironment } = require('square');

async function test() {
  console.log('Testing Square SDK v43...\n');
  
  try {
    const client = new SquareClient({
      token: 'test-token',
      environment: SquareEnvironment.Production
    });
    
    console.log('✓ Client created');
    
    // Test what's available
    console.log('\nChecking API access patterns:');
    
    // Check client properties
    const props = Object.keys(client).filter(k => !k.startsWith('_'));
    console.log('Client properties:', props);
    
    // Try to list available APIs
    if (client.locations) {
      console.log('\n✓ client.locations exists');
      console.log('  Type:', typeof client.locations);
      console.log('  Constructor:', client.locations.constructor.name);
      
      // Check if it has the methods we need
      if (client.locations.listLocations) {
        console.log('  ✓ Has listLocations method');
      } else if (client.locations.list) {
        console.log('  ✓ Has list method');
      }
    } else {
      console.log('\n❌ client.locations does not exist');
    }
    
  } catch (error) {
    console.error('Error:', error.message);
  }
}

test();