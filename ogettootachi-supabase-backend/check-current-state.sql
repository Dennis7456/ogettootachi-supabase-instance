-- Check Current State of Legal Resources
-- This script checks what legal resource documents exist and where they are

-- ===========================================
-- 1. CHECK BLOG_POST_FILES TABLE
-- ===========================================

-- Check all records in blog_post_files
SELECT 
  'All records in blog_post_files:' as status,
  COUNT(*) as count
FROM blog_post_files;

-- Check records with blog-documents URLs
SELECT 
  'Records with blog-documents URLs:' as status,
  COUNT(*) as count
FROM blog_post_files 
WHERE file_url LIKE '%blog-documents%';

-- Check records with legal-resources-documents URLs
SELECT 
  'Records with legal-resources-documents URLs:' as status,
  COUNT(*) as count
FROM blog_post_files 
WHERE file_url LIKE '%legal-resources-documents%';

-- Show specific records
SELECT 
  id,
  file_name,
  file_url,
  blog_post_id,
  created_at
FROM blog_post_files 
WHERE file_url LIKE '%blog-documents%' OR file_url LIKE '%legal-resources-documents%'
ORDER BY created_at DESC;

-- ===========================================
-- 2. CHECK LEGAL_RESOURCES TABLE
-- ===========================================

-- Check if legal_resources table exists and has data
SELECT 
  'Records in legal_resources table:' as status,
  COUNT(*) as count
FROM legal_resources;

-- Show legal resources records
SELECT 
  id,
  title,
  file_name,
  file_url,
  category,
  created_at
FROM legal_resources 
ORDER BY created_at DESC;

-- ===========================================
-- 3. IDENTIFY MIGRATION NEEDS
-- ===========================================

-- Find records that need migration (blog-documents URLs with NULL blog_post_id)
SELECT 
  'Records needing migration (blog-documents with NULL blog_post_id):' as status,
  COUNT(*) as count
FROM blog_post_files 
WHERE file_url LIKE '%blog-documents%'
  AND blog_post_id IS NULL;

-- Show these records
SELECT 
  id,
  file_name,
  file_url,
  created_at
FROM blog_post_files 
WHERE file_url LIKE '%blog-documents%'
  AND blog_post_id IS NULL
ORDER BY created_at DESC;
