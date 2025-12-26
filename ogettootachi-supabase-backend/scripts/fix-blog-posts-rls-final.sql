-- FINAL RLS FIX for blog_posts table
-- Based on database analysis: author_id is STRING type, auth.uid() is UUID type
-- Solution: Cast auth.uid() to TEXT to match author_id column type

-- Drop all existing problematic policies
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

DROP POLICY IF EXISTS "Users can delete their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can delete blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff users can delete blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Comprehensive blog post delete policy" ON blog_posts;
DROP POLICY IF EXISTS "Simple blog post delete policy" ON blog_posts;
DROP POLICY IF EXISTS "Authors can delete own posts" ON blog_posts;
DROP POLICY IF EXISTS "Type safe authors can delete posts" ON blog_posts;
DROP POLICY IF EXISTS "Cast fix authors delete posts" ON blog_posts;

-- Create the correct UPDATE policy with proper type casting
-- author_id (STRING) = auth.uid()::text (UUID cast to TEXT)
CREATE POLICY "Final authors can update posts" ON blog_posts
FOR UPDATE
TO authenticated
USING (author_id = auth.uid()::text)
WITH CHECK (author_id = auth.uid()::text);

-- Create the correct DELETE policy with proper type casting
CREATE POLICY "Final authors can delete posts" ON blog_posts
FOR DELETE
TO authenticated
USING (author_id = auth.uid()::text);

-- Verify the fix will work by testing the logic
-- This should return 'PERMISSION GRANTED' if the current user is the author
SELECT 
  CASE 
    WHEN author_id = auth.uid()::text THEN 'PERMISSION GRANTED - Update will work!'
    ELSE 'PERMISSION DENIED - User is not the author'
  END as permission_test,
  author_id as article_author_id,
  auth.uid()::text as current_user_id,
  author_id = auth.uid()::text as exact_match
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