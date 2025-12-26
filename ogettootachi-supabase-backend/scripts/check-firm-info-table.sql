-- Check firm_information table structure
-- Run this first to see what exists

-- Check if table exists
SELECT EXISTS (
  SELECT FROM information_schema.tables 
  WHERE table_schema = 'public' 
  AND table_name = 'firm_information'
) AS table_exists;

-- Check columns if table exists
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'firm_information'
ORDER BY ordinal_position;

-- Check existing data
SELECT key, version, created_at, updated_at
FROM firm_information
ORDER BY key;

-- Check RLS status
SELECT tablename, rowsecurity 
FROM pg_tables 
WHERE tablename = 'firm_information';

-- Check policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual
FROM pg_policies
WHERE tablename = 'firm_information';
