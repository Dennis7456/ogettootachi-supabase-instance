-- Check RLS policies for blog_posts table
-- Run this in your Supabase SQL Editor

-- 1. Check if RLS is enabled on blog_posts table
SELECT schemaname, tablename, rowsecurity 
FROM pg_tables 
WHERE tablename = 'blog_posts';

-- 2. Check existing RLS policies for blog_posts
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
WHERE tablename = 'blog_posts';

-- 3. Check current user authentication
SELECT 
    auth.uid() as current_user_id,
    auth.role() as current_role;

-- 4. Check if current user has a profile
SELECT id, email, role, is_active 
FROM profiles 
WHERE id = auth.uid();

-- 5. Test blog_posts table access
SELECT COUNT(*) as total_posts 
FROM blog_posts;

-- 6. Check table structure
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns 
WHERE table_name = 'blog_posts' 
ORDER BY ordinal_position;