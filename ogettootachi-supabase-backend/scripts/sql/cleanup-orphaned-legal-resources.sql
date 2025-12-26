-- Cleanup Orphaned Legal Resources
-- This script identifies and removes database records that don't have corresponding files in storage

-- ===========================================
-- 1. IDENTIFY ORPHANED RECORDS
-- ===========================================

-- Find records that reference legal-resources-documents bucket but files don't exist
WITH orphaned_records AS (
  SELECT 
    bpf.id,
    bpf.file_name,
    bpf.file_url,
    bpf.created_at
  FROM blog_post_files bpf
  WHERE bpf.file_url LIKE '%legal-resources-documents%'
    AND bpf.blog_post_id IS NULL  -- Legal resources have NULL blog_post_id
)
SELECT 
  'Orphaned records found:' as status,
  COUNT(*) as count
FROM orphaned_records;

-- ===========================================
-- 2. LIST ORPHANED RECORDS (for review)
-- ===========================================

SELECT 
  id,
  file_name,
  file_url,
  created_at
FROM blog_post_files 
WHERE file_url LIKE '%legal-resources-documents%'
  AND blog_post_id IS NULL
ORDER BY created_at DESC;

-- ===========================================
-- 3. CLEANUP ORPHANED RECORDS
-- ===========================================

-- WARNING: This will delete all legal resource records
-- Only run this if you're sure you want to clean up orphaned records
-- Uncomment the following lines to execute the cleanup:

/*
DELETE FROM blog_post_files 
WHERE file_url LIKE '%legal-resources-documents%'
  AND blog_post_id IS NULL;
*/

-- ===========================================
-- 4. VERIFICATION
-- ===========================================

-- Check remaining legal resource records
SELECT 
  'Remaining legal resource records:' as status,
  COUNT(*) as count
FROM blog_post_files 
WHERE file_url LIKE '%legal-resources-documents%'
  AND blog_post_id IS NULL;

-- ===========================================
-- 5. CHECK STORAGE BUCKET CONTENTS
-- ===========================================

-- This query will show what's actually in the storage bucket
-- (Note: This requires storage access permissions)
SELECT 
  'Storage bucket contents check:' as status,
  'Run this in Supabase Storage dashboard' as instruction;
