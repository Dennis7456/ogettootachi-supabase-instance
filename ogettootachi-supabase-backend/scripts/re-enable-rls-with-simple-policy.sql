-- Re-enable RLS with the simplest possible policy
-- Run this AFTER testing with RLS disabled

-- Re-enable RLS on blog_posts table
ALTER TABLE blog_posts ENABLE ROW LEVEL SECURITY;

-- Create the absolute simplest policy possible
-- This allows ALL authenticated users to update ANY blog post
-- (We can make it more restrictive later once we confirm it works)
CREATE POLICY "Simple allow all authenticated updates" ON blog_posts
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Simple allow all authenticated deletes" ON blog_posts
FOR DELETE
TO authenticated
USING (true);

-- Show the new policies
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
  schemaname,
  tablename,
  rowsecurity as rls_enabled,
  forcerowsecurity
FROM pg_tables 
WHERE tablename = 'blog_posts';

SELECT 'RLS re-enabled with permissive policies' as status
UNION ALL
SELECT 'Test the update operation in the UI'
UNION ALL
SELECT 'If it works, we can make policies more restrictive';