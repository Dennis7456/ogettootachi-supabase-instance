-- Type-safe RLS fix for blog_posts table
-- This handles the UUID/TEXT casting issue properly

-- First, let's understand the data types we're working with
SELECT 
  'Current analysis' as info,
  auth.uid() as current_user_id,
  pg_typeof(auth.uid()) as uid_type,
  (SELECT author_id FROM blog_posts WHERE id = '4847dd3e-a80c-46c9-bec4-17efd47ec6a2') as article_author_id,
  pg_typeof((SELECT author_id FROM blog_posts WHERE id = '4847dd3e-a80c-46c9-bec4-17efd47ec6a2')) as author_id_type;

-- Drop all existing problematic policies
DROP POLICY IF EXISTS "Users can update their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Authors can update their posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff users can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Authenticated users can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Comprehensive blog post update policy" ON blog_posts;
DROP POLICY IF EXISTS "Simple blog post update policy" ON blog_posts;
DROP POLICY IF EXISTS "Authors can update own posts" ON blog_posts;

DROP POLICY IF EXISTS "Users can delete their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can delete blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff users can delete blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Comprehensive blog post delete policy" ON blog_posts;
DROP POLICY IF EXISTS "Simple blog post delete policy" ON blog_posts;
DROP POLICY IF EXISTS "Authors can delete own posts" ON blog_posts;

-- Create type-safe UPDATE policy
-- Handle both UUID and TEXT types properly
CREATE POLICY "Type safe authors can update posts" ON blog_posts
FOR UPDATE
TO authenticated
USING (
  -- Handle case where author_id is UUID type
  (pg_typeof(author_id) = 'uuid'::regtype AND author_id = auth.uid())
  OR
  -- Handle case where author_id is TEXT type
  (pg_typeof(author_id) = 'text'::regtype AND author_id = auth.uid()::text)
  OR
  -- Handle case where author_id is VARCHAR type
  (pg_typeof(author_id) = 'character varying'::regtype AND author_id = auth.uid()::text)
)
WITH CHECK (
  -- Same conditions for the updated data
  (pg_typeof(author_id) = 'uuid'::regtype AND author_id = auth.uid())
  OR
  (pg_typeof(author_id) = 'text'::regtype AND author_id = auth.uid()::text)
  OR
  (pg_typeof(author_id) = 'character varying'::regtype AND author_id = auth.uid()::text)
);

-- Create type-safe DELETE policy
CREATE POLICY "Type safe authors can delete posts" ON blog_posts
FOR DELETE
TO authenticated
USING (
  -- Handle different data types properly
  (pg_typeof(author_id) = 'uuid'::regtype AND author_id = auth.uid())
  OR
  (pg_typeof(author_id) = 'text'::regtype AND author_id = auth.uid()::text)
  OR
  (pg_typeof(author_id) = 'character varying'::regtype AND author_id = auth.uid()::text)
);

-- Test the permission logic
SELECT 
  'Permission test' as test_type,
  CASE 
    WHEN (
      (pg_typeof(author_id) = 'uuid'::regtype AND author_id = auth.uid())
      OR
      (pg_typeof(author_id) = 'text'::regtype AND author_id = auth.uid()::text)
      OR
      (pg_typeof(author_id) = 'character varying'::regtype AND author_id = auth.uid()::text)
    ) THEN 'PERMISSION GRANTED - Update should work'
    ELSE 'PERMISSION DENIED - Update will fail'
  END as permission_result,
  auth.uid() as current_user,
  author_id as article_author,
  pg_typeof(author_id) as author_id_type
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