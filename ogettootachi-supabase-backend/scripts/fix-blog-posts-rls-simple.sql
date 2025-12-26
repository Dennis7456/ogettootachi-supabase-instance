-- Simple fix for blog posts RLS without staff_users table dependency
-- This addresses the 403 error when updating existing news articles

-- First, check what tables actually exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND table_name LIKE '%staff%' OR table_name LIKE '%user%';

-- Check current user info
SELECT 
  auth.uid() as current_user_id,
  auth.jwt() ->> 'role' as jwt_role,
  auth.jwt() -> 'user_metadata' as user_metadata;

-- Check the specific article that's failing to update
SELECT 
  id,
  title,
  author_id,
  status,
  created_at,
  updated_at
FROM blog_posts 
WHERE id = '4847dd3e-a80c-46c9-bec4-17efd47ec6a2';

-- Check current RLS policies
SELECT 
  schemaname, 
  tablename, 
  policyname, 
  permissive, 
  roles, 
  cmd, 
  qual, 
  with_check 
FROM pg_policies 
WHERE tablename = 'blog_posts' 
ORDER BY cmd, policyname;

-- Drop all existing problematic policies
DROP POLICY IF EXISTS "Users can update their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Authors can update their posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff users can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Authenticated users can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Comprehensive blog post update policy" ON blog_posts;

-- Create a simple UPDATE policy that allows authors to update their own posts
-- and checks for staff role in user metadata
CREATE POLICY "Simple blog post update policy" ON blog_posts
FOR UPDATE
TO authenticated
USING (
  -- Allow if user is the author of the post
  author_id = auth.uid()::text
  OR
  -- Allow if user has staff role in JWT metadata
  (auth.jwt() -> 'user_metadata' ->> 'role') = 'staff'
  OR
  (auth.jwt() -> 'user_metadata' ->> 'user_type') = 'staff'
  OR
  -- Allow if user has staff role in raw_user_meta_data (check auth.users table)
  EXISTS (
    SELECT 1 FROM auth.users 
    WHERE auth.users.id = auth.uid() 
    AND (
      auth.users.raw_user_meta_data->>'role' = 'staff' 
      OR auth.users.raw_user_meta_data->>'user_type' = 'staff'
      OR auth.users.raw_user_meta_data->>'role' = 'admin'
    )
  )
)
WITH CHECK (
  -- Same conditions for the updated data
  author_id = auth.uid()::text
  OR
  (auth.jwt() -> 'user_metadata' ->> 'role') = 'staff'
  OR
  (auth.jwt() -> 'user_metadata' ->> 'user_type') = 'staff'
  OR
  EXISTS (
    SELECT 1 FROM auth.users 
    WHERE auth.users.id = auth.uid() 
    AND (
      auth.users.raw_user_meta_data->>'role' = 'staff' 
      OR auth.users.raw_user_meta_data->>'user_type' = 'staff'
      OR auth.users.raw_user_meta_data->>'role' = 'admin'
    )
  )
);

-- Drop existing DELETE policies
DROP POLICY IF EXISTS "Users can delete their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can delete blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff users can delete blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Comprehensive blog post delete policy" ON blog_posts;

-- Create a simple DELETE policy
CREATE POLICY "Simple blog post delete policy" ON blog_posts
FOR DELETE
TO authenticated
USING (
  -- Allow if user is the author of the post
  author_id = auth.uid()::text
  OR
  -- Allow if user has staff role in JWT metadata
  (auth.jwt() -> 'user_metadata' ->> 'role') = 'staff'
  OR
  (auth.jwt() -> 'user_metadata' ->> 'user_type') = 'staff'
  OR
  -- Allow if user has staff role in raw_user_meta_data
  EXISTS (
    SELECT 1 FROM auth.users 
    WHERE auth.users.id = auth.uid() 
    AND (
      auth.users.raw_user_meta_data->>'role' = 'staff' 
      OR auth.users.raw_user_meta_data->>'user_type' = 'staff'
      OR auth.users.raw_user_meta_data->>'role' = 'admin'
    )
  )
);

-- Check the user metadata for the current user to debug
SELECT 
  id,
  email,
  raw_user_meta_data,
  user_metadata,
  created_at
FROM auth.users 
WHERE id = auth.uid();

-- Verify the new policies are created
SELECT 
  schemaname, 
  tablename, 
  policyname, 
  permissive, 
  roles, 
  cmd, 
  qual, 
  with_check 
FROM pg_policies 
WHERE tablename = 'blog_posts' 
AND cmd IN ('UPDATE', 'DELETE')
ORDER BY cmd, policyname;