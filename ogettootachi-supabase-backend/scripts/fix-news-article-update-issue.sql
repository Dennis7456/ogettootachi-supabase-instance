-- Comprehensive fix for news article update RLS issue
-- This addresses the 403 error when updating existing news articles

-- First, let's check the current user and their permissions
SELECT 
  auth.uid() as current_user_id,
  auth.jwt() ->> 'role' as jwt_role,
  auth.jwt() -> 'user_metadata' as user_metadata;

-- Check if the current user is in staff_users table
SELECT * FROM staff_users WHERE user_id = auth.uid();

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

-- Check current RLS policies on blog_posts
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

-- Drop all existing UPDATE policies to start fresh
DROP POLICY IF EXISTS "Users can update their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Authors can update their posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff users can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Authenticated users can update blog posts" ON blog_posts;

-- Create a comprehensive UPDATE policy that covers all scenarios
CREATE POLICY "Comprehensive blog post update policy" ON blog_posts
FOR UPDATE
TO authenticated
USING (
  -- Allow if user is the author
  author_id = auth.uid()::text
  OR
  -- Allow if user is staff (multiple ways to check)
  EXISTS (
    SELECT 1 FROM staff_users 
    WHERE staff_users.user_id = auth.uid()
  )
  OR
  -- Allow if user has staff role in metadata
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
    )
  )
)
WITH CHECK (
  -- Same conditions for the updated data
  author_id = auth.uid()::text
  OR
  EXISTS (
    SELECT 1 FROM staff_users 
    WHERE staff_users.user_id = auth.uid()
  )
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
    )
  )
);

-- Also fix DELETE policy
DROP POLICY IF EXISTS "Users can delete their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can delete blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff users can delete blog posts" ON blog_posts;

CREATE POLICY "Comprehensive blog post delete policy" ON blog_posts
FOR DELETE
TO authenticated
USING (
  -- Allow if user is the author
  author_id = auth.uid()::text
  OR
  -- Allow if user is staff (multiple ways to check)
  EXISTS (
    SELECT 1 FROM staff_users 
    WHERE staff_users.user_id = auth.uid()
  )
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
    )
  )
);

-- Test the policy by attempting an update (this should work now)
-- UPDATE blog_posts 
-- SET updated_at = NOW()
-- WHERE id = '4847dd3e-a80c-46c9-bec4-17efd47ec6a2';

-- Verify the new policies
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