// Test Square SDK imports
const Square = require('square');
console.log('Square exports:', Object.keys(Square));

// Try different import patterns
try {
  const { Client, Environment } = require('square');
  console.log('Old pattern - Client:', typeof Client, 'Environment:', typeof Environment);
} catch (e) {
  console.log('Old pattern failed:', e.message);
}

try {
  const { SquareClient, SquareEnvironment } = require('square');
  console.log('New pattern - SquareClient:', typeof SquareClient, 'SquareEnvironment:', typeof SquareEnvironment);
  
  // Test creating a client
  const client = new SquareClient({
    accessToken: 'test',
    environment: SquareEnvironment.Sandbox
  });
  console.log('Client created successfully');
  console.log('Client APIs:', Object.keys(client).filter(key => key.endsWith('Api')));
} catch (e) {
  console.log('New pattern failed:', e.message);
}