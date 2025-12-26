-- STEP BY STEP RLS FIX
-- Run each section separately to identify where the issue is

-- ============================================
-- STEP 1: Check current RLS status
-- ============================================
SELECT 
  tablename,
  rowsecurity as rls_enabled
FROM pg_tables 
WHERE tablename = 'blog_posts';

-- ============================================
-- STEP 2: Check current policies
-- ============================================
SELECT policyname, cmd FROM pg_policies WHERE tablename = 'blog_posts';

-- ============================================
-- STEP 3: Disable RLS (run this separately)
-- ============================================
ALTER TABLE blog_posts DISABLE ROW LEVEL SECURITY;

-- ============================================
-- STEP 4: Verify RLS is disabled
-- ============================================
SELECT 
  tablename,
  rowsecurity as rls_should_be_false
FROM pg_tables 
WHERE tablename = 'blog_posts';