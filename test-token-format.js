const { SquareClient, SquareEnvironment } = require('square');

// Test different ways to initialize the client
console.log('Testing Square SDK v43 initialization...\n');

// Test 1: Using accessToken
try {
  const client1 = new SquareClient({
    accessToken: 'test-token',
    environment: SquareEnvironment.Sandbox
  });
  console.log('❌ accessToken method worked (old SDK)');
} catch (e) {
  console.log('✓ accessToken method failed (expected for v43)');
}

// Test 2: Using token
try {
  const client2 = new SquareClient({
    token: 'test-token',
    environment: SquareEnvironment.Sandbox
  });
  console.log('✓ token method worked (new SDK v43)');
  console.log('  Available APIs:', Object.keys(client2).filter(k => !k.startsWith('_')));
  console.log('  Has locations?', !!client2.locations);
  console.log('  Has orders?', !!client2.orders);
} catch (e) {
  console.log('❌ token method failed:', e.message);
}

// Test 3: Check SquareClient Options interface
console.log('\nSquareClient constructor expects:', typeof SquareClient);
console.log('SquareEnvironment values:', Object.keys(SquareEnvironment || {}));