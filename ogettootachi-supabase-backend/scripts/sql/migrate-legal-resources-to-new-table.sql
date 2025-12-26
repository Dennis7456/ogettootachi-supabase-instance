-- Migrate Legal Resources to New Table
-- This script migrates any existing legal resource data from blog_post_files to legal_resources

-- ===========================================
-- 1. CHECK FOR EXISTING LEGAL RESOURCE DATA
-- ===========================================

-- Check if there are any legal resource records in blog_post_files
SELECT 
  'Existing legal resource records in blog_post_files:' as status,
  COUNT(*) as count
FROM blog_post_files 
WHERE file_url LIKE '%legal-resources-documents%'
  AND blog_post_id IS NULL;

-- ===========================================
-- 2. MIGRATE DATA (if any exists)
-- ===========================================

-- Insert legal resource records from blog_post_files into legal_resources
INSERT INTO legal_resources (
  file_name,
  file_url,
  file_type,
  file_size,
  title,
  description,
  category,
  is_public,
  author_id,
  created_at,
  updated_at
)
SELECT 
  file_name,
  file_url,
  file_type,
  file_size,
  COALESCE(file_name, 'Untitled Document') as title,
  '' as description,
  'Legal Resources - Documents' as category,
  true as is_public,
  NULL as author_id, -- Legal resources don't have specific authors
  created_at,
  updated_at
FROM blog_post_files 
WHERE file_url LIKE '%legal-resources-documents%'
  AND blog_post_id IS NULL
  AND NOT EXISTS (
    SELECT 1 FROM legal_resources 
    WHERE legal_resources.file_url = blog_post_files.file_url
  );

-- ===========================================
-- 3. VERIFY MIGRATION
-- ===========================================

-- Check how many records were migrated
SELECT 
  'Records migrated to legal_resources:' as status,
  COUNT(*) as count
FROM legal_resources;

-- Check if any legal resource records still exist in blog_post_files
SELECT 
  'Remaining legal resource records in blog_post_files:' as status,
  COUNT(*) as count
FROM blog_post_files 
WHERE file_url LIKE '%legal-resources-documents%'
  AND blog_post_id IS NULL;

-- ===========================================
-- 4. CLEANUP OLD RECORDS (OPTIONAL)
-- ===========================================

-- WARNING: Only run this if you're sure the migration was successful
-- Uncomment the following lines to delete old legal resource records:

/*
DELETE FROM blog_post_files 
WHERE file_url LIKE '%legal-resources-documents%'
  AND blog_post_id IS NULL;
*/

-- ===========================================
-- 5. VERIFY FINAL STATE
-- ===========================================

-- Check final state
SELECT 
  'Final verification:' as status,
  'Legal resources should now be in legal_resources table only' as message;

-- Show sample records from new table
SELECT 
  id,
  title,
  file_name,
  category,
  created_at
FROM legal_resources 
ORDER BY created_at DESC 
LIMIT 5;
