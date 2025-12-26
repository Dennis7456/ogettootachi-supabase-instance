-- Check Legal Resources Status
-- This script helps diagnose the mismatch between database records and storage files

-- ===========================================
-- 1. CHECK DATABASE RECORDS
-- ===========================================

SELECT 
  'Database Records' as source,
  COUNT(*) as count,
  'Records in blog_post_files table' as description
FROM blog_post_files 
WHERE file_url LIKE '%legal-resources-documents%'
  AND blog_post_id IS NULL;

-- ===========================================
-- 2. LIST ALL LEGAL RESOURCE RECORDS
-- ===========================================

SELECT 
  id,
  file_name,
  file_url,
  file_type,
  file_size,
  created_at,
  CASE 
    WHEN file_url LIKE '%legal-resources-documents%' THEN 'Legal Resource'
    ELSE 'Other'
  END as record_type
FROM blog_post_files 
WHERE file_url LIKE '%legal-resources-documents%'
  AND blog_post_id IS NULL
ORDER BY created_at DESC;

-- ===========================================
-- 3. CHECK FOR ANY BLOG POST RECORDS
-- ===========================================

SELECT 
  'Blog Post Records' as source,
  COUNT(*) as count,
  'Records with blog_post_id' as description
FROM blog_post_files 
WHERE blog_post_id IS NOT NULL;

-- ===========================================
-- 4. CHECK STORAGE BUCKET (if accessible)
-- ===========================================

-- Note: This query may not work depending on permissions
-- Check the Supabase Storage dashboard instead
SELECT 
  'Storage Check' as status,
  'Check legal-resources-documents bucket in Storage dashboard' as instruction;

-- ===========================================
-- 5. RECOMMENDATIONS
-- ===========================================

SELECT 
  'Next Steps:' as action,
  '1. Check Storage dashboard for actual files' as step1,
  '2. Compare with database records above' as step2,
  '3. Delete orphaned database records if needed' as step3,
  '4. Test file upload to verify bucket is working' as step4;
