-- Re-enable RLS with simple, working policies
-- Run this AFTER testing with RLS disabled

-- Re-enable RLS on blog_posts table
ALTER TABLE blog_posts ENABLE ROW LEVEL SECURITY;

-- Create very simple policies that should work
-- Allow ALL authenticated users to update/delete ANY blog post
-- (We can make this more restrictive later once we confirm it works)

CREATE POLICY "Allow authenticated updates" ON blog_posts
FOR UPDATE
TO authenticated
USING (true)
WITH CHECK (true);

CREATE POLICY "Allow authenticated deletes" ON blog_posts
FOR DELETE
TO authenticated
USING (true);

-- Also ensure SELECT policy exists for reading
CREATE POLICY "Allow authenticated reads" ON blog_posts
FOR SELECT
TO authenticated
USING (true);

-- Show the new policies
SELECT 
  policyname, 
  cmd, 
  permissive,
  roles,
  qual, 
  with_check 
FROM pg_policies 
WHERE tablename = 'blog_posts' 
ORDER BY cmd, policyname;

-- Show RLS status
SELECT 
  schemaname,
  tablename,
  rowsecurity as rls_enabled,
  forcerowsecurity
FROM pg_tables 
WHERE tablename = 'blog_posts';

SELECT '✅ RLS RE-ENABLED WITH PERMISSIVE POLICIES' as status
UNION ALL
SELECT '=========================================' as status
UNION ALL
SELECT '1. RLS is now ENABLED with simple policies' as instruction
UNION ALL
SELECT '2. ALL authenticated users can update/delete ANY post' as instruction
UNION ALL
SELECT '3. Test the update operation in the UI' as instruction
UNION ALL
SELECT '4. If it works, we can make policies more restrictive later' as instruction
UNION ALL
SELECT '=========================================' as status;