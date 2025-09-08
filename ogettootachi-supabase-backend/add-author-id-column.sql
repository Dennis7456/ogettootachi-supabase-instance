-- Add author_id column to blog_posts table if it doesn't exist
DO $$
BEGIN
    -- Check if author_id column exists
    IF NOT EXISTS (
        SELECT 1 
        FROM information_schema.columns 
        WHERE table_name = 'blog_posts' 
        AND table_schema = 'public' 
        AND column_name = 'author_id'
    ) THEN
        -- Add author_id column
        ALTER TABLE blog_posts 
        ADD COLUMN author_id UUID REFERENCES profiles(id) ON DELETE SET NULL;
        
        RAISE NOTICE 'Added author_id column to blog_posts table';
    ELSE
        RAISE NOTICE 'author_id column already exists in blog_posts table';
    END IF;
END $$;

-- Add index on author_id for better performance
CREATE INDEX IF NOT EXISTS idx_blog_posts_author_id ON blog_posts(author_id);

-- Verify the column was added
SELECT 
  column_name, 
  data_type, 
  is_nullable, 
  column_default
FROM information_schema.columns 
WHERE table_name = 'blog_posts' 
AND table_schema = 'public'
AND column_name = 'author_id';
