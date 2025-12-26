-- Fix RLS policies specifically for news management
-- Allow staff users to manage all "Firm News" articles for collaboration

-- Check current policies
SELECT policyname, cmd FROM pg_policies WHERE tablename = 'blog_posts';

-- Drop existing restrictive UPDATE policy if it exists
DROP POLICY IF EXISTS "Staff can update own posts, admin can update any" ON blog_posts;
DROP POLICY IF EXISTS "Users can update their own blog posts" ON blog_posts;
DROP POLICY IF EXISTS "Staff can only update their own posts" ON blog_posts;

-- Create a more permissive UPDATE policy for news management
-- Allow staff to update any "Firm News" article (for collaboration)
-- Allow admin to update any article
CREATE POLICY "News management update policy" ON blog_posts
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
                -- Staff can update any "Firm News" post (for news collaboration)
                (profiles.role = 'staff' AND blog_posts.category = 'Firm News')
                OR
                -- Staff can update their own posts of any category
                (profiles.role = 'staff' AND blog_posts.author_id = auth.uid())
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
                -- Staff can update any "Firm News" post (for news collaboration)
                (profiles.role = 'staff' AND blog_posts.category = 'Firm News')
                OR
                -- Staff can update their own posts of any category
                (profiles.role = 'staff' AND blog_posts.author_id = auth.uid())
            )
        )
    );

-- Also update the DELETE policy for consistency
DROP POLICY IF EXISTS "Staff can delete own posts, admin can delete any" ON blog_posts;

CREATE POLICY "News management delete policy" ON blog_posts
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
                -- Staff can delete any "Firm News" post (for news collaboration)
                (profiles.role = 'staff' AND blog_posts.category = 'Firm News')
                OR
                -- Staff can delete their own posts of any category
                (profiles.role = 'staff' AND blog_posts.author_id = auth.uid())
            )
        )
    );

-- Verify the new policies
SELECT 
    policyname,
    cmd,
    qual
FROM pg_policies 
WHERE tablename = 'blog_posts'
AND policyname LIKE '%News management%'
ORDER BY cmd;

-- Test query to verify access
SELECT 
    'Testing access...' as test,
    COUNT(*) as total_posts,
    COUNT(CASE WHEN category = 'Firm News' THEN 1 END) as firm_news_posts
FROM blog_posts;