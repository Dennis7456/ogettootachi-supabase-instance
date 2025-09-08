-- Check existing policies for blog_post_files table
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

-- Check existing storage policies
SELECT 
  policyname, 
  permissive, 
  roles, 
  cmd, 
  qual 
FROM pg_policies 
WHERE tablename = 'objects' 
AND schemaname = 'storage'
AND policyname LIKE '%blog%'
ORDER BY policyname;