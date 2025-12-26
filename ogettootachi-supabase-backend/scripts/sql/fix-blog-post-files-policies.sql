-- Fix RLS policies for blog_post_files table
-- This script creates the necessary RLS policies for blog post file management

-- 1. INSERT policy - Allow authenticated users to create blog post files
CREATE POLICY "Allow authenticated users to create blog post files"
ON blog_post_files
FOR INSERT
TO authenticated
WITH CHECK (
  auth.role() = 'authenticated'
);

-- 2. SELECT policy - Allow authenticated users to read blog post files
CREATE POLICY "Allow authenticated users to read blog post files"
ON blog_post_files
FOR SELECT
TO authenticated
USING (auth.role() = 'authenticated');

-- 3. SELECT policy - Allow public read access to blog post files (for published posts)
CREATE POLICY "Allow public read access to blog post files"
ON blog_post_files
FOR SELECT
TO anon
USING (
  EXISTS (
    SELECT 1 FROM blog_posts 
    WHERE blog_posts.id = blog_post_files.blog_post_id 
    AND blog_posts.status = 'published'
    AND blog_posts.is_public = true
  )
);

-- 4. UPDATE policy - Allow authenticated users to update blog post files
CREATE POLICY "Allow authenticated users to update blog post files"
ON blog_post_files
FOR UPDATE
TO authenticated
USING (auth.role() = 'authenticated')
WITH CHECK (auth.role() = 'authenticated');

-- 5. DELETE policy - Allow authenticated users to delete blog post files
CREATE POLICY "Allow authenticated users to delete blog post files"
ON blog_post_files
FOR DELETE
TO authenticated
USING (auth.role() = 'authenticated');

-- Verify the policies were created
SELECT 
  schemaname, 
  tablename, 
  policyname, 
  permissive, 
  roles, 
  cmd, 
  qual 
FROM pg_policies 
WHERE tablename = 'blog_post_files' 
AND schemaname = 'public'
ORDER BY policyname;
