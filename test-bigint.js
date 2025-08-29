// Test BigInt handling
console.log('Testing BigInt conversion...\n');

// Test the conversion function
function bigIntToNumber(value) {
  if (typeof value === 'bigint') {
    return Number(value);
  }
  return value || 0;
}

// Test cases
const testCases = [
  { name: 'BigInt 1000', value: BigInt(1000), expected: 1000 },
  { name: 'BigInt 0', value: BigInt(0), expected: 0 },
  { name: 'Regular number', value: 500, expected: 500 },
  { name: 'Undefined', value: undefined, expected: 0 },
  { name: 'Null', value: null, expected: 0 }
];

testCases.forEach(test => {
  const result = bigIntToNumber(test.value);
  const passed = result === test.expected;
  console.log(`${test.name}: ${passed ? '✅' : '❌'} (got ${result}, expected ${test.expected})`);
});

// Test JSON serialization
console.log('\nTesting JSON serialization...');
const orderWithBigInt = {
  id: 'test123',
  totalMoney: { amount: BigInt(1500), currency: 'USD' }
};

try {
  JSON.stringify(orderWithBigInt);
  console.log('❌ Direct serialization should fail');
} catch (e) {
  console.log('✅ Direct serialization fails as expected:', e.message);
}

const transformedOrder = {
  id: orderWithBigInt.id,
  total_money_amount: bigIntToNumber(orderWithBigInt.totalMoney.amount),
  currency: orderWithBigInt.totalMoney.currency
};

try {
  const json = JSON.stringify(transformedOrder);
  console.log('✅ Transformed serialization works:', json);
} catch (e) {
  console.log('❌ Transformed serialization failed:', e.message);
}