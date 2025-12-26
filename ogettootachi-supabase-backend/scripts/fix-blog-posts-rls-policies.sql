-- Fix RLS policies for blog_posts table to allow staff updates
-- This addresses the "new row violates row-level security policy" error

-- First, check current policies
SELECT 
    policyname,
    cmd,
    roles,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'blog_posts';

-- Drop existing restrictive policies if they exist
DROP POLICY IF EXISTS "Users can only update their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can only update their own posts" ON blog_posts;
DROP POLICY IF EXISTS "Users can update their own blog posts" ON blog_posts;

-- Create new policies that allow proper staff access

-- 1. Allow staff and admin users to SELECT all blog posts
CREATE POLICY "Staff and admin can view all blog posts" ON blog_posts
    FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.role IN ('staff', 'admin')
            AND profiles.is_active = true
        )
    );

-- 2. Allow staff and admin users to INSERT blog posts
CREATE POLICY "Staff and admin can create blog posts" ON blog_posts
    FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.role IN ('staff', 'admin')
            AND profiles.is_active = true
        )
    );

-- 3. Allow staff to UPDATE their own posts, admin can update any post
CREATE POLICY "Staff can update own posts, admin can update any" ON blog_posts
    FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.is_active = true
            AND (
                -- Admin can update any post
                profiles.role = 'admin'
                OR 
                -- Staff can update their own posts OR posts with null author_id (fallback)
                (profiles.role = 'staff' AND (blog_posts.author_id = auth.uid() OR blog_posts.author_id IS NULL))
            )
        )
    )
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.is_active = true
            AND (
                -- Admin can update any post
                profiles.role = 'admin'
                OR 
                -- Staff can update their own posts OR posts with null author_id (fallback)
                (profiles.role = 'staff' AND (blog_posts.author_id = auth.uid() OR blog_posts.author_id IS NULL))
            )
        )
    );

-- 4. Allow staff to DELETE their own posts, admin can delete any post
CREATE POLICY "Staff can delete own posts, admin can delete any" ON blog_posts
    FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM profiles 
            WHERE profiles.id = auth.uid() 
            AND profiles.is_active = true
            AND (
                -- Admin can delete any post
                profiles.role = 'admin'
                OR 
                -- Staff can delete their own posts OR posts with null author_id (fallback)
                (profiles.role = 'staff' AND (blog_posts.author_id = auth.uid() OR blog_posts.author_id IS NULL))
            )
        )
    );

-- 5. Allow public users to SELECT published posts only
CREATE POLICY "Public can view published blog posts" ON blog_posts
    FOR SELECT
    USING (
        status = 'published' 
        AND is_public = true
    );

-- Verify the new policies
SELECT 
    policyname,
    cmd,
    roles,
    qual,
    with_check
FROM pg_policies 
WHERE tablename = 'blog_posts'
ORDER BY cmd, policyname;

-- Test the policies by checking current user access
SELECT 
    auth.uid() as current_user_id,
    auth.role() as current_role,
    (SELECT role FROM profiles WHERE id = auth.uid()) as user_profile_role;

-- Check if current user can access blog_posts
SELECT COUNT(*) as accessible_posts 
FROM blog_posts;