-- Migrate Legal Resources from blog-documents to legal-resources-documents bucket
-- This script helps migrate files between storage buckets and update database records

-- ===========================================
-- 1. CHECK CURRENT STATE
-- ===========================================

-- Check what's in blog_post_files table
SELECT 
  'Records in blog_post_files table:' as status,
  COUNT(*) as count
FROM blog_post_files 
WHERE file_url LIKE '%blog-documents%';

-- Check what's in legal_resources table
SELECT 
  'Records in legal_resources table:' as status,
  COUNT(*) as count
FROM legal_resources;

-- Check specific records that might need migration
SELECT 
  id,
  file_name,
  file_url,
  blog_post_id,
  created_at
FROM blog_post_files 
WHERE file_url LIKE '%blog-documents%'
ORDER BY created_at DESC;

-- ===========================================
-- 2. IDENTIFY LEGAL RESOURCE RECORDS
-- ===========================================

-- Find records that look like legal resources (no blog_post_id)
SELECT 
  'Potential legal resource records in blog_post_files:' as status,
  COUNT(*) as count
FROM blog_post_files 
WHERE file_url LIKE '%blog-documents%'
  AND blog_post_id IS NULL;

-- ===========================================
-- 3. MANUAL MIGRATION STEPS
-- ===========================================

-- NOTE: Storage bucket migration requires manual steps in Supabase Dashboard
-- The following steps need to be done manually:

/*
MANUAL STEPS REQUIRED:

1. Go to Supabase Dashboard > Storage
2. Navigate to 'blog-documents' bucket
3. Find the file: 1757290973458-lyrd696ank.pdf
4. Download the file to your local machine
5. Navigate to 'legal-resources-documents' bucket
6. Upload the file to the new bucket
7. Note the new file URL
8. Update the database record with the new URL

ALTERNATIVE: Use Supabase CLI or API to copy files between buckets
*/

-- ===========================================
-- 4. UPDATE DATABASE RECORDS
-- ===========================================

-- Example: Update a specific record with new URL
-- Replace 'OLD_URL' and 'NEW_URL' with actual URLs
/*
UPDATE blog_post_files 
SET file_url = 'NEW_URL'
WHERE file_url = 'OLD_URL';
*/

-- ===========================================
-- 5. MIGRATE TO LEGAL_RESOURCES TABLE
-- ===========================================

-- After updating URLs, migrate records to legal_resources table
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
  NULL as author_id,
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
-- 6. CLEANUP OLD RECORDS
-- ===========================================

-- After successful migration, delete old records
-- WARNING: Only run this after confirming migration was successful
/*
DELETE FROM blog_post_files 
WHERE file_url LIKE '%blog-documents%'
  AND blog_post_id IS NULL;
*/

-- ===========================================
-- 7. VERIFICATION
-- ===========================================

-- Check final state
SELECT 
  'Final verification:' as status,
  'All legal resources should be in legal_resources table with legal-resources-documents URLs' as message;

-- Show all legal resources
SELECT 
  id,
  title,
  file_name,
  file_url,
  category,
  created_at
FROM legal_resources 
ORDER BY created_at DESC;

-- Check if any legal resources still reference blog-documents bucket
SELECT 
  'Legal resources with blog-documents URLs (should be 0):' as status,
  COUNT(*) as count
FROM legal_resources 
WHERE file_url LIKE '%blog-documents%';
