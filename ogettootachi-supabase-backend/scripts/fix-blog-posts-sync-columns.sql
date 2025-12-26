-- Fix blog_posts table - Add missing sync columns
-- This will resolve the "Could not find the 'last_synced_at' column" error

-- Add missing sync columns to blog_posts table
ALTER TABLE blog_posts 
ADD COLUMN IF NOT EXISTS last_synced_at TIMESTAMPTZ,
ADD COLUMN IF NOT EXISTS sync_status TEXT DEFAULT 'pending',
ADD COLUMN IF NOT EXISTS sync_error TEXT,
ADD COLUMN IF NOT EXISTS hygraph_id TEXT;

-- Create index for better performance on sync queries
CREATE INDEX IF NOT EXISTS idx_blog_posts_sync_status ON blog_posts(sync_status);
CREATE INDEX IF NOT EXISTS idx_blog_posts_last_synced ON blog_posts(last_synced_at);

-- Update existing records to have proper sync status
UPDATE blog_posts 
SET sync_status = 'pending', 
    last_synced_at = NULL 
WHERE sync_status IS NULL;

-- Verify the changes
SELECT column_name, data_type, is_nullable 
FROM information_schema.columns 
WHERE table_name = 'blog_posts' 
  AND column_name IN ('last_synced_at', 'sync_status', 'sync_error', 'hygraph_id')
ORDER BY column_name;