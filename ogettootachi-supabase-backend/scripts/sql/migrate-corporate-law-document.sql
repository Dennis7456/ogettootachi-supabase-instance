-- Migrate Corporate Law Document
-- This script migrates the specific Corporate Law document to the new system

-- ===========================================
-- 1. MANUAL STEPS REQUIRED
-- ===========================================

/*
MANUAL STEPS (Do these first):

1. Go to Supabase Dashboard → Storage
2. Navigate to 'blog-documents' bucket
3. Find file: 1757290973458-lyrd696ank.pdf
4. Download the file to your local machine
5. Navigate to 'legal-resources-documents' bucket
6. Upload the file to the new bucket
7. Note the new URL (it will be different)
8. Update the UPDATE statement below with the new URL
*/

-- ===========================================
-- 2. UPDATE FILE URL
-- ===========================================

-- Update the file URL to point to the new bucket
-- Replace 'NEW_URL_HERE' with the actual new URL from step 7 above
UPDATE blog_post_files 
SET file_url = 'NEW_URL_HERE'
WHERE id = 'afe67c2b-549e-4d5b-80fd-1d63abe40c91';

-- ===========================================
-- 3. MIGRATE TO LEGAL_RESOURCES TABLE
-- ===========================================

-- Migrate the record to the new legal_resources table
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
  'Corporate Law' as title,
  'Principles of Corporate Law - Study Material' as description,
  'Legal Resources - Documents' as category,
  true as is_public,
  NULL as author_id,
  created_at,
  updated_at
FROM blog_post_files 
WHERE id = 'afe67c2b-549e-4d5b-80fd-1d63abe40c91';

-- ===========================================
-- 4. VERIFY MIGRATION
-- ===========================================

-- Check that the record was migrated
SELECT 
  'Corporate Law document in legal_resources:' as status,
  COUNT(*) as count
FROM legal_resources 
WHERE file_name = 'Corporate law.pdf';

-- Show the migrated record
SELECT 
  id,
  title,
  file_name,
  file_url,
  category,
  created_at
FROM legal_resources 
WHERE file_name = 'Corporate law.pdf';

-- ===========================================
-- 5. CLEANUP OLD RECORD
-- ===========================================

-- After verifying the migration worked, delete the old record
-- WARNING: Only run this after confirming migration was successful
/*
DELETE FROM blog_post_files 
WHERE id = 'afe67c2b-549e-4d5b-80fd-1d63abe40c91';
*/

-- ===========================================
-- 6. FINAL VERIFICATION
-- ===========================================

-- Check that no legal resources remain in blog_post_files
SELECT 
  'Legal resource records remaining in blog_post_files:' as status,
  COUNT(*) as count
FROM blog_post_files 
WHERE file_url LIKE '%blog-documents%'
  AND blog_post_id IS NULL;

-- Should be 0 after successful migration
