-- Fix RLS policies for blog_post_files table ONLY
-- (Storage policies already exist, so we skip those)

-- Check if policies already exist first
DO $$
BEGIN
    -- Only create policies if they don't exist
    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'blog_post_files' 
        AND schemaname = 'public'
        AND policyname = 'Allow authenticated users to create blog post files'
    ) THEN
        -- 1. INSERT policy - Allow authenticated users to create blog post files
        CREATE POLICY "Allow authenticated users to create blog post files"
        ON blog_post_files
        FOR INSERT
        TO authenticated
        WITH CHECK (auth.role() = 'authenticated');
        
        RAISE NOTICE 'Created INSERT policy for blog_post_files';
    ELSE
        RAISE NOTICE 'INSERT policy for blog_post_files already exists';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'blog_post_files' 
        AND schemaname = 'public'
        AND policyname = 'Allow authenticated users to read blog post files'
    ) THEN
        -- 2. SELECT policy - Allow authenticated users to read blog post files
        CREATE POLICY "Allow authenticated users to read blog post files"
        ON blog_post_files
        FOR SELECT
        TO authenticated
        USING (auth.role() = 'authenticated');
        
        RAISE NOTICE 'Created SELECT policy for authenticated users on blog_post_files';
    ELSE
        RAISE NOTICE 'SELECT policy for authenticated users on blog_post_files already exists';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'blog_post_files' 
        AND schemaname = 'public'
        AND policyname = 'Allow public read access to blog post files'
    ) THEN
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
        
        RAISE NOTICE 'Created SELECT policy for public access on blog_post_files';
    ELSE
        RAISE NOTICE 'SELECT policy for public access on blog_post_files already exists';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'blog_post_files' 
        AND schemaname = 'public'
        AND policyname = 'Allow authenticated users to update blog post files'
    ) THEN
        -- 4. UPDATE policy - Allow authenticated users to update blog post files
        CREATE POLICY "Allow authenticated users to update blog post files"
        ON blog_post_files
        FOR UPDATE
        TO authenticated
        USING (auth.role() = 'authenticated')
        WITH CHECK (auth.role() = 'authenticated');
        
        RAISE NOTICE 'Created UPDATE policy for blog_post_files';
    ELSE
        RAISE NOTICE 'UPDATE policy for blog_post_files already exists';
    END IF;

    IF NOT EXISTS (
        SELECT 1 FROM pg_policies 
        WHERE tablename = 'blog_post_files' 
        AND schemaname = 'public'
        AND policyname = 'Allow authenticated users to delete blog post files'
    ) THEN
        -- 5. DELETE policy - Allow authenticated users to delete blog post files
        CREATE POLICY "Allow authenticated users to delete blog post files"
        ON blog_post_files
        FOR DELETE
        TO authenticated
        USING (auth.role() = 'authenticated');
        
        RAISE NOTICE 'Created DELETE policy for blog_post_files';
    ELSE
        RAISE NOTICE 'DELETE policy for blog_post_files already exists';
    END IF;
END $$;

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
