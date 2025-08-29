-- Fix line_items table to handle large catalog_version numbers
-- The catalog_version from Square can exceed integer limits

-- Change catalog_version from integer to bigint
ALTER TABLE line_items 
ALTER COLUMN catalog_version TYPE bigint;

-- Verify the change
SELECT 
  column_name,
  data_type,
  numeric_precision
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name = 'line_items'
  AND column_name = 'catalog_version';