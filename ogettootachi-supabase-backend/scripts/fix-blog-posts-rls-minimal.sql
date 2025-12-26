-- Minimal fix for blog posts RLS - just allow authors to update their own posts
-- This should definitely work and resolve the 403 error

-- Check the current user and the article author
SELECT 
  'Current User' as type,
  auth.uid() as user_id,
  auth.jwt() ->> 'email' as email
UNION ALL
SELECT 
  'Article Author' as type,
  author_id as user_id,
  'Unknown' as email
FROM blog_posts 
WHERE id = '4847dd3e-a80c-46c9-bec4-17efd47ec6a2';

-- Drop all existing UPDATE and DELETE policies to start clean
DROP POLICY IF EXISTS "Users can update their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Authors can update their posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff users can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Authenticated users can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Comprehensive blog post update policy" ON blog_posts;
DROP POLICY IF EXISTS "Simple blog post update policy" ON blog_posts;

DROP POLICY IF EXISTS "Users can delete their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can delete blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff users can delete blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Comprehensive blog post delete policy" ON blog_posts;
DROP POLICY IF EXISTS "Simple blog post delete policy" ON blog_posts;

-- Create the most basic UPDATE policy - authors can update their own posts
CREATE POLICY "Authors can update own posts" ON blog_posts
FOR UPDATE
TO authenticated
USING (author_id = auth.uid()::text)
WITH CHECK (author_id = auth.uid()::text);

-- Create the most basic DELETE policy - authors can delete their own posts
CREATE POLICY "Authors can delete own posts" ON blog_posts
FOR DELETE
TO authenticated
USING (author_id = auth.uid()::text);

-- Test if the current user matches the article author
SELECT 
  CASE 
    WHEN auth.uid()::text = author_id THEN 'MATCH - Update should work'
    ELSE 'NO MATCH - Update will fail'
  END as permission_check,
  auth.uid()::text as current_user,
  author_id as article_author
FROM blog_posts 
WHERE id = '4847dd3e-a80c-46c9-bec4-17efd47ec6a2';

-- Show the final policies
SELECT 
  policyname, 
  cmd, 
  qual, 
  with_check 
FROM pg_policies 
WHERE tablename = 'blog_posts' 
AND cmd IN ('UPDATE', 'DELETE')
ORDER BY cmd, policyname;