-- Fix blog_posts RLS policies to allow admins to manage all posts
-- and staff to manage posts with null author_id (legacy posts)

-- Drop existing restrictive policies
DROP POLICY IF EXISTS "Authors can update their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Authors can delete their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Public can read published blog posts" ON blog_posts;

-- Create a function to check if user is admin
CREATE OR REPLACE FUNCTION is_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM profiles 
        WHERE id = auth.uid() 
        AND role = 'admin'
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Create a function to check if user is staff or admin
CREATE OR REPLACE FUNCTION is_staff_or_admin()
RETURNS BOOLEAN AS $$
BEGIN
    RETURN EXISTS (
        SELECT 1 FROM profiles 
        WHERE id = auth.uid() 
        AND role IN ('staff', 'admin')
    );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Policy for reading blog posts:
-- - Public can read published posts that are marked as public
-- - Authors can read their own posts (any status)
-- - Staff/Admin can read all posts
CREATE POLICY "Read blog posts" ON blog_posts
    FOR SELECT USING (
        -- Published and public posts are visible to everyone
        (status = 'published' AND is_public = true)
        -- Authors can see their own posts
        OR auth.uid() = author_id
        -- Staff and admins can see all posts
        OR is_staff_or_admin()
    );

-- Policy for updating blog posts:
-- - Authors can update their own posts
-- - Admins can update any post
-- - Staff can update posts with null author_id (legacy posts)
CREATE POLICY "Update blog posts" ON blog_posts
    FOR UPDATE USING (
        -- Authors can update their own posts
        auth.uid() = author_id
        -- Admins can update any post
        OR is_admin()
        -- Staff can update posts with null author_id (legacy/orphaned posts)
        OR (author_id IS NULL AND is_staff_or_admin())
    );

-- Policy for deleting blog posts:
-- - Authors can delete their own posts
-- - Admins can delete any post
CREATE POLICY "Delete blog posts" ON blog_posts
    FOR DELETE USING (
        -- Authors can delete their own posts
        auth.uid() = author_id
        -- Admins can delete any post
        OR is_admin()
    );

-- Grant execute on helper functions
GRANT EXECUTE ON FUNCTION is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION is_staff_or_admin() TO authenticated;
