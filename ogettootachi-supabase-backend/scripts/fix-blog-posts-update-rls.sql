-- Fix RLS policies for blog_posts table to allow updates
-- This addresses the 403 error when trying to update existing news articles

-- First, check current policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check 
FROM pg_policies 
WHERE tablename = 'blog_posts';

-- Drop existing problematic policies if they exist
DROP POLICY IF EXISTS "Users can update their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can update blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Authors can update their posts" ON blog_posts;

-- Create comprehensive update policy for staff users
CREATE POLICY "Staff users can update blog posts" ON blog_posts
FOR UPDATE
TO authenticated
USING (
  -- Allow if user is staff (has staff role or is in staff table)
  EXISTS (
    SELECT 1 FROM auth.users 
    WHERE auth.users.id = auth.uid() 
    AND (
      auth.users.raw_user_meta_data->>'role' = 'staff' 
      OR auth.users.raw_user_meta_data->>'user_type' = 'staff'
      OR EXISTS (
        SELECT 1 FROM staff_users 
        WHERE staff_users.user_id = auth.uid()
      )
    )
  )
  -- OR allow if user is the author of the post
  OR author_id = auth.uid()::text
)
WITH CHECK (
  -- Same conditions for the updated data
  EXISTS (
    SELECT 1 FROM auth.users 
    WHERE auth.users.id = auth.uid() 
    AND (
      auth.users.raw_user_meta_data->>'role' = 'staff' 
      OR auth.users.raw_user_meta_data->>'user_type' = 'staff'
      OR EXISTS (
        SELECT 1 FROM staff_users 
        WHERE staff_users.user_id = auth.uid()
      )
    )
  )
  OR author_id = auth.uid()::text
);

-- Also ensure delete policy exists
DROP POLICY IF EXISTS "Staff users can delete blog posts" ON blog_posts;
CREATE POLICY "Staff users can delete blog posts" ON blog_posts
FOR DELETE
TO authenticated
USING (
  -- Allow if user is staff
  EXISTS (
    SELECT 1 FROM auth.users 
    WHERE auth.users.id = auth.uid() 
    AND (
      auth.users.raw_user_meta_data->>'role' = 'staff' 
      OR auth.users.raw_user_meta_data->>'user_type' = 'staff'
      OR EXISTS (
        SELECT 1 FROM staff_users 
        WHERE staff_users.user_id = auth.uid()
      )
    )
  )
  -- OR allow if user is the author of the post
  OR author_id = auth.uid()::text
);

-- Verify the policies are created
SELECT schemaname, tablename, policyname, permissive, roles, cmd, qual, with_check 
FROM pg_policies 
WHERE tablename = 'blog_posts' 
AND cmd IN ('UPDATE', 'DELETE');