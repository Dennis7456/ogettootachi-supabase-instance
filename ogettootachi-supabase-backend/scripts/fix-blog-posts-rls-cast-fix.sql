-- Simple casting fix for blog_posts RLS
-- Explicitly cast both sides to the same type to avoid operator errors

-- Check the current situation
SELECT 
  'Data type analysis' as info,
  auth.uid() as current_user_uuid,
  auth.uid()::text as current_user_text,
  (SELECT author_id FROM blog_posts WHERE id = '4847dd3e-a80c-46c9-bec4-17efd47ec6a2') as article_author,
  pg_typeof(auth.uid()) as uid_type,
  pg_typeof((SELECT author_id FROM blog_posts WHERE id = '4847dd3e-a80c-46c9-bec4-17efd47ec6a2')) as author_id_type;

-- Drop all existing policies to start clean
DROP POLICY IF EXISTS "Users can update their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Authors can update their posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff users can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Authenticated users can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Comprehensive blog post update policy" ON blog_posts;
DROP POLICY IF EXISTS "Simple blog post update policy" ON blog_posts;
DROP POLICY IF EXISTS "Authors can update own posts" ON blog_posts;
DROP POLICY IF EXISTS "Type safe authors can update posts" ON blog_posts;

DROP POLICY IF EXISTS "Users can delete their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can delete blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff users can delete blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Comprehensive blog post delete policy" ON blog_posts;
DROP POLICY IF EXISTS "Simple blog post delete policy" ON blog_posts;
DROP POLICY IF EXISTS "Authors can delete own posts" ON blog_posts;
DROP POLICY IF EXISTS "Type safe authors can delete posts" ON blog_posts;

-- Create simple UPDATE policy with explicit text casting
CREATE POLICY "Cast fix authors update posts" ON blog_posts
FOR UPDATE
TO authenticated
USING (author_id = auth.uid()::text)
WITH CHECK (author_id = auth.uid()::text);

-- Create simple DELETE policy with explicit text casting
CREATE POLICY "Cast fix authors delete posts" ON blog_posts
FOR DELETE
TO authenticated
USING (author_id = auth.uid()::text);

-- Test if this resolves the permission issue
SELECT 
  'Permission test with casting' as test_type,
  CASE 
    WHEN author_id = auth.uid()::text THEN 'SUCCESS - Permission granted'
    ELSE 'FAILED - Permission denied'
  END as result,
  author_id as article_author_id,
  auth.uid()::text as current_user_id,
  author_id = auth.uid()::text as exact_match
FROM blog_posts 
WHERE id = '4847dd3e-a80c-46c9-bec4-17efd47ec6a2';

-- Verify the policies were created
SELECT 
  policyname, 
  cmd, 
  qual, 
  with_check 
FROM pg_policies 
WHERE tablename = 'blog_posts' 
AND cmd IN ('UPDATE', 'DELETE')
ORDER BY cmd, policyname;