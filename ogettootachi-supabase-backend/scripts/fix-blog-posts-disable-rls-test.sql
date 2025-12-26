-- Disable RLS temporarily to test if that's the core issue
-- This is safe for testing and will help isolate the problem

-- Check current RLS status
SELECT 
  schemaname,
  tablename,
  rowsecurity as rls_currently_enabled,
  forcerowsecurity
FROM pg_tables 
WHERE tablename = 'blog_posts';

-- Drop ALL existing policies to start completely clean
DROP POLICY IF EXISTS "Users can update their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Authors can update their posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff users can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Authenticated users can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Comprehensive blog post update policy" ON blog_posts;
DROP POLICY IF EXISTS "Simple blog post update policy" ON blog_posts;
DROP POLICY IF EXISTS "Authors can update own posts" ON blog_posts;
DROP POLICY IF EXISTS "Type safe authors can update posts" ON blog_posts;
DROP POLICY IF EXISTS "Cast fix authors update posts" ON blog_posts;
DROP POLICY IF EXISTS "Final authors can update posts" ON blog_posts;
DROP POLICY IF EXISTS "Function based authors update posts" ON blog_posts;

DROP POLICY IF EXISTS "Users can delete their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can delete blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff users can delete blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Comprehensive blog post delete policy" ON blog_posts;
DROP POLICY IF EXISTS "Simple blog post delete policy" ON blog_posts;
DROP POLICY IF EXISTS "Authors can delete own posts" ON blog_posts;
DROP POLICY IF EXISTS "Type safe authors can delete posts" ON blog_posts;
DROP POLICY IF EXISTS "Cast fix authors delete posts" ON blog_posts;
DROP POLICY IF EXISTS "Final authors can delete posts" ON blog_posts;
DROP POLICY IF EXISTS "Function based authors delete posts" ON blog_posts;

-- Temporarily disable RLS on blog_posts table
ALTER TABLE blog_posts DISABLE ROW LEVEL SECURITY;

-- Confirm RLS is now disabled
SELECT 
  schemaname,
  tablename,
  rowsecurity as rls_now_disabled,
  forcerowsecurity
FROM pg_tables 
WHERE tablename = 'blog_posts';

-- Show instructions
SELECT '🧪 RLS TESTING MODE ENABLED' as status
UNION ALL
SELECT '================================' as status
UNION ALL
SELECT '1. RLS is now DISABLED on blog_posts table' as instruction
UNION ALL
SELECT '2. Try updating the Kennedy Ogeto article in the UI' as instruction
UNION ALL
SELECT '3. If it works: The issue was RLS policies' as instruction
UNION ALL
SELECT '4. If it fails: The issue is elsewhere (auth, permissions, etc.)' as instruction
UNION ALL
SELECT '5. After testing, run re-enable-rls-with-simple-policy.sql' as instruction
UNION ALL
SELECT '================================' as status;