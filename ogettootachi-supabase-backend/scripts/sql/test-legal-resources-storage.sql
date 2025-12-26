-- Test script to verify legal-resources-documents storage setup
-- Run this in your Supabase SQL Editor to check if everything is configured correctly

-- ===========================================
-- 1. CHECK BUCKET EXISTS
-- ===========================================
SELECT 
  id, 
  name, 
  public, 
  file_size_limit, 
  allowed_mime_types,
  created_at
FROM storage.buckets 
WHERE name = 'legal-resources-documents';

-- ===========================================
-- 2. CHECK STORAGE POLICIES
-- ===========================================
SELECT 
  policyname, 
  permissive, 
  roles, 
  cmd, 
  qual 
FROM pg_policies 
WHERE tablename = 'objects' 
AND schemaname = 'storage'
AND policyname LIKE '%legal%'
ORDER BY policyname;

-- ===========================================
-- 3. CHECK ALL STORAGE POLICIES
-- ===========================================
SELECT 
  policyname, 
  permissive, 
  roles, 
  cmd
FROM pg_policies 
WHERE tablename = 'objects' 
AND schemaname = 'storage'
ORDER BY policyname;

-- ===========================================
-- 4. CHECK BLOG_POST_FILES TABLE SCHEMA
-- ===========================================
SELECT 
  column_name, 
  data_type, 
  is_nullable, 
  column_default
FROM information_schema.columns 
WHERE table_name = 'blog_post_files' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- ===========================================
-- 5. TEST STORAGE ACCESS (if policies exist)
-- ===========================================
-- This will only work if the policies are properly set up
-- SELECT * FROM storage.objects WHERE bucket_id = 'legal-resources-documents' LIMIT 5;
