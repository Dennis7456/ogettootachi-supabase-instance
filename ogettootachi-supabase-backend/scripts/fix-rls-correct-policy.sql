-- CORRECT RLS FIX based on database analysis
-- author_id is TEXT type, auth.uid() is UUID type
-- We need to cast auth.uid() to TEXT for comparison

-- First, check the actual column type
SELECT 
  column_name,
  data_type,
  udt_name
FROM information_schema.columns 
WHERE table_name = 'blog_posts' 
AND column_name = 'author_id';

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

-- Make sure RLS is enabled
ALTER TABLE blog_posts ENABLE ROW LEVEL SECURITY;

-- Create UPDATE policy with correct type casting
-- The key is: author_id::uuid = auth.uid() (cast author_id TO uuid, not the other way)
CREATE POLICY "Correct authors can update posts" ON blog_posts
FOR UPDATE
TO authenticated
USING (author_id::uuid = auth.uid())
WITH CHECK (author_id::uuid = auth.uid());

-- Create DELETE policy with correct type casting
CREATE POLICY "Correct authors can delete posts" ON blog_posts
FOR DELETE
TO authenticated
USING (author_id::uuid = auth.uid());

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

-- Show RLS status
SELECT 
  tablename,
  rowsecurity as rls_enabled
FROM pg_tables 
WHERE tablename = 'blog_posts';