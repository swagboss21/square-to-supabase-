-- Fix 1: Change percentage fields to handle larger values
-- Current: DECIMAL(5,4) only allows -9.9999 to 9.9999
-- New: DECIMAL(7,4) allows -999.9999 to 999.9999 (handles percentages like 15.0000)

ALTER TABLE order_taxes 
ALTER COLUMN percentage TYPE DECIMAL(7,4);

ALTER TABLE order_discounts 
ALTER COLUMN percentage TYPE DECIMAL(7,4);

-- Verify the changes
SELECT 
  table_name,
  column_name,
  data_type,
  numeric_precision,
  numeric_scale
FROM information_schema.columns
WHERE table_schema = 'public'
  AND column_name = 'percentage'
  AND table_name IN ('order_taxes', 'order_discounts');