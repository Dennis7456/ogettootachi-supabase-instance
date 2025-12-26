-- ============================================================================
-- CHECK EXISTING TABLES AND STRUCTURE
-- ============================================================================
-- Run this first to see what already exists in your database
-- ============================================================================

-- 1. List all existing tables
SELECT 
  table_name,
  table_type
FROM information_schema.tables
WHERE table_schema = 'public'
  AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- 2. Check if specific tables exist
SELECT 
  CASE WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'practice_areas') 
    THEN '✓ EXISTS' ELSE '✗ MISSING' END as practice_areas,
  CASE WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'blog_posts') 
    THEN '✓ EXISTS' ELSE '✗ MISSING' END as blog_posts,
  CASE WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'job_postings') 
    THEN '✓ EXISTS' ELSE '✗ MISSING' END as job_postings,
  CASE WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'contact_messages') 
    THEN '✓ EXISTS' ELSE '✗ MISSING' END as contact_messages,
  CASE WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'appointments') 
    THEN '✓ EXISTS' ELSE '✗ MISSING' END as appointments,
  CASE WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'firm_information') 
    THEN '✓ EXISTS' ELSE '✗ MISSING' END as firm_information,
  CASE WHEN EXISTS (SELECT 1 FROM information_schema.tables WHERE table_name = 'profiles') 
    THEN '✓ EXISTS' ELSE '✗ MISSING' END as profiles;

-- 3. Count rows in existing tables (to see if you have data)
DO $$
DECLARE
  table_record RECORD;
  row_count INTEGER;
BEGIN
  FOR table_record IN 
    SELECT table_name 
    FROM information_schema.tables 
    WHERE table_schema = 'public' 
      AND table_type = 'BASE TABLE'
      AND table_name IN ('practice_areas', 'blog_posts', 'job_postings', 
                         'contact_messages', 'appointments', 'firm_information', 'profiles')
  LOOP
    EXECUTE format('SELECT COUNT(*) FROM %I', table_record.table_name) INTO row_count;
    RAISE NOTICE '% has % rows', table_record.table_name, row_count;
  END LOOP;
END $$;

-- 4. Check structure of existing tables
SELECT 
  table_name,
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns
WHERE table_schema = 'public'
  AND table_name IN ('practice_areas', 'blog_posts', 'job_postings', 
                     'contact_messages', 'appointments', 'firm_information', 'profiles')
ORDER BY table_name, ordinal_position;
