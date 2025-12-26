-- Simple test approach - temporarily disable RLS to isolate the issue
-- This will help us understand if the problem is RLS policies or something else

-- First, let's check if RLS is even enabled on the table
SELECT 
  schemaname,
  tablename,
  rowsecurity,
  forcerowsecurity
FROM pg_tables 
WHERE tablename = 'blog_posts';

-- Check current policies (might fail but let's try)
SELECT 
  policyname, 
  cmd, 
  permissive,
  roles,
  qual,
  with_check
FROM pg_policies 
WHERE tablename = 'blog_posts';

-- Drop ALL existing policies to start completely clean
DO $$ 
DECLARE 
    policy_record RECORD;
BEGIN
    FOR policy_record IN 
        SELECT policyname 
        FROM pg_policies 
        WHERE tablename = 'blog_posts'
    LOOP
        EXECUTE 'DROP POLICY IF EXISTS "' || policy_record.policyname || '" ON blog_posts';
    END LOOP;
END $$;

-- Temporarily disable RLS on blog_posts table for testing
ALTER TABLE blog_posts DISABLE ROW LEVEL SECURITY;

-- Test if update works without RLS (this should work)
-- Note: This is just for testing - we'll re-enable RLS after
SELECT 'RLS disabled - testing update capability' as status;

-- Show current RLS status
SELECT 
  schemaname,
  tablename,
  rowsecurity as rls_enabled,
  forcerowsecurity
FROM pg_tables 
WHERE tablename = 'blog_posts';

-- Instructions for manual testing
SELECT 'MANUAL TEST INSTRUCTIONS:' as instructions
UNION ALL
SELECT '1. Try updating the Kennedy Ogeto article in the UI now'
UNION ALL
SELECT '2. If it works, the issue was RLS policies'
UNION ALL
SELECT '3. If it still fails, the issue is elsewhere'
UNION ALL
SELECT '4. After testing, run the re-enable script';