-- RLS Fix without direct casting in the policy
-- Uses a function approach to handle the type conversion safely

-- First, let's create a helper function to safely compare user IDs
CREATE OR REPLACE FUNCTION auth.user_id_matches_text(text_id text)
RETURNS boolean
LANGUAGE sql
SECURITY DEFINER
AS $$
  SELECT text_id = auth.uid()::text;
$$;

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
DROP POLICY IF EXISTS "Final authors can update posts" ON blog_posts;

DROP POLICY IF EXISTS "Users can delete their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can delete blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff users can delete blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Comprehensive blog post delete policy" ON blog_posts;
DROP POLICY IF EXISTS "Simple blog post delete policy" ON blog_posts;
DROP POLICY IF EXISTS "Authors can delete own posts" ON blog_posts;
DROP POLICY IF EXISTS "Type safe authors can delete posts" ON blog_posts;
DROP POLICY IF EXISTS "Cast fix authors delete posts" ON blog_posts;
DROP POLICY IF EXISTS "Final authors can delete posts" ON blog_posts;

-- Create UPDATE policy using the helper function
CREATE POLICY "Function based authors update posts" ON blog_posts
FOR UPDATE
TO authenticated
USING (auth.user_id_matches_text(author_id))
WITH CHECK (auth.user_id_matches_text(author_id));

-- Create DELETE policy using the helper function
CREATE POLICY "Function based authors delete posts" ON blog_posts
FOR DELETE
TO authenticated
USING (auth.user_id_matches_text(author_id));

-- Test the helper function directly
SELECT 
  'Testing helper function' as test_type,
  auth.user_id_matches_text(author_id) as function_result,
  CASE 
    WHEN auth.user_id_matches_text(author_id) THEN 'PERMISSION GRANTED - Update will work!'
    ELSE 'PERMISSION DENIED - User is not the author'
  END as permission_test,
  author_id as article_author_id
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