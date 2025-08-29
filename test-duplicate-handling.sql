-- Check orders before and after sync
-- Run this before sync
SELECT 
  COUNT(*) as total_orders,
  MAX(synced_at) as last_sync_time,
  MIN(created_at) as oldest_order,
  MAX(created_at) as newest_order
FROM orders;

-- After running sync again, check if synced_at updated
SELECT 
  id,
  created_at,
  updated_at,
  synced_at,
  state
FROM orders
WHERE id IN ('neGtx7rdIHmR76iAY5M3wk9eV', 'JVL8KYSLEQEwi2BE21BfkWjeV')
ORDER BY created_at DESC;