-- FIX: Allow ALL staff users to update/delete blog posts
-- This is the most practical solution for a collaborative CMS

-- First, check current policies
SELECT policyname, cmd FROM pg_policies WHERE tablename = 'blog_posts';

-- Drop ALL existing UPDATE and DELETE policies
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
DROP POLICY IF EXISTS "Allow authenticated updates" ON blog_posts;
DROP POLICY IF EXISTS "Correct authors can update posts" ON blog_posts;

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
DROP POLICY IF EXISTS "Allow authenticated deletes" ON blog_posts;
DROP POLICY IF EXISTS "Correct authors can delete posts" ON blog_posts;

-- Make sure RLS is enabled
ALTER TABLE blog_posts ENABLE ROW LEVEL SECURITY;

-- Create UPDATE policy that allows ANY authenticated user who is staff
-- Check if user exists in profiles table with staff or admin role
CREATE POLICY "Staff can update any blog post" ON blog_posts
FOR UPDATE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role IN ('staff', 'admin')
  )
)
WITH CHECK (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role IN ('staff', 'admin')
  )
);

-- Create DELETE policy that allows ANY authenticated user who is staff
CREATE POLICY "Staff can delete any blog post" ON blog_posts
FOR DELETE
TO authenticated
USING (
  EXISTS (
    SELECT 1 FROM profiles 
    WHERE profiles.id = auth.uid() 
    AND profiles.role IN ('staff', 'admin')
  )
);

-- Verify the policies were created
SELECT 
  policyname, 
  cmd, 
  qual
FROM pg_policies 
WHERE tablename = 'blog_posts' 
AND cmd IN ('UPDATE', 'DELETE')
ORDER BY cmd, policyname;

-- Show RLS status
SELECT 
  tablename,
  rowsecurity as rls_enabled
FROM pg_tables 
WHERE tablename = 'blog_posts';

-- Show success message
SELECT '✅ RLS policies updated!' as status
UNION ALL
SELECT 'Now ANY staff or admin user can update/delete blog posts' as status;