-- Analyze the database structure before creating RLS fixes
-- This will help us understand data types and avoid casting errors

-- 1. Check the blog_posts table structure
SELECT 
  column_name,
  data_type,
  is_nullable,
  column_default
FROM information_schema.columns 
WHERE table_name = 'blog_posts' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- 2. Check what auth.uid() returns (should be UUID)
SELECT 
  auth.uid() as current_user_id,
  pg_typeof(auth.uid()) as uid_type;

-- 3. Check the author_id column type and sample data
SELECT 
  id,
  author_id,
  pg_typeof(author_id) as author_id_type,
  title,
  status
FROM blog_posts 
WHERE id = '4847dd3e-a80c-46c9-bec4-17efd47ec6a2';

-- 4. Check all tables in the public schema
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
ORDER BY table_name;

-- 5. Check if there are any user-related tables
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
AND (table_name LIKE '%user%' OR table_name LIKE '%staff%' OR table_name LIKE '%profile%')
ORDER BY table_name;

-- 6. Check current RLS policies on blog_posts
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

-- 7. Check auth.users table structure (if accessible)
SELECT 
  column_name,
  data_type,
  is_nullable
FROM information_schema.columns 
WHERE table_name = 'users' 
AND table_schema = 'auth'
ORDER BY ordinal_position;

-- 8. Check current user info from auth.users
SELECT 
  id,
  pg_typeof(id) as id_type,
  email,
  raw_user_meta_data,
  user_metadata,
  created_at
FROM auth.users 
WHERE id = auth.uid();

-- 9. Test type compatibility
SELECT 
  auth.uid() as current_user_uuid,
  auth.uid()::text as current_user_text,
  (SELECT author_id FROM blog_posts WHERE id = '4847dd3e-a80c-46c9-bec4-17efd47ec6a2') as article_author,
  pg_typeof(auth.uid()) as uid_type,
  pg_typeof((SELECT author_id FROM blog_posts WHERE id = '4847dd3e-a80c-46c9-bec4-17efd47ec6a2')) as author_id_type;