-- ============================================================================
-- NEWS SYSTEM DATABASE SETUP
-- ============================================================================
-- This script sets up the necessary database components for the news system
-- Run this in your Supabase SQL Editor
-- ============================================================================

-- 1. Add view_count column to blog_posts table (if it doesn't exist)
-- ============================================================================
ALTER TABLE blog_posts
ADD COLUMN IF NOT EXISTS view_count INTEGER DEFAULT 0;

-- Add index for better performance
CREATE INDEX IF NOT EXISTS idx_blog_posts_view_count ON blog_posts(view_count);

-- 2. Create function to increment view count
-- ============================================================================
CREATE OR REPLACE FUNCTION increment_view_count(post_id UUID)
RETURNS void AS $$
BEGIN
  UPDATE blog_posts
  SET view_count = COALESCE(view_count, 0) + 1
  WHERE id = post_id;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission to authenticated users
GRANT EXECUTE ON FUNCTION increment_view_count(UUID) TO authenticated;
GRANT EXECUTE ON FUNCTION increment_view_count(UUID) TO anon;

-- 3. Add is_featured column (if it doesn't exist)
-- ============================================================================
ALTER TABLE blog_posts
ADD COLUMN IF NOT EXISTS is_featured BOOLEAN DEFAULT false;

-- Add index for featured posts
CREATE INDEX IF NOT EXISTS idx_blog_posts_is_featured ON blog_posts(is_featured);

-- 4. Add tags column (if it doesn't exist)
-- ============================================================================
ALTER TABLE blog_posts
ADD COLUMN IF NOT EXISTS tags TEXT[] DEFAULT '{}';

-- Add GIN index for tags array for better search performance
CREATE INDEX IF NOT EXISTS idx_blog_posts_tags ON blog_posts USING GIN(tags);

-- 5. Update existing posts to ensure they have default values
-- ============================================================================
UPDATE blog_posts
SET view_count = 0
WHERE view_count IS NULL;

UPDATE blog_posts
SET is_featured = false
WHERE is_featured IS NULL;

UPDATE blog_posts
SET tags = '{}'
WHERE tags IS NULL;

-- 6. Create index for category filtering (for news)
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_blog_posts_category ON blog_posts(category);

-- 7. Create composite index for news queries
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_blog_posts_news 
ON blog_posts(category, status, created_at DESC)
WHERE category = 'Firm News';

-- 8. Add RLS policies for news (if not already present)
-- ============================================================================

-- Enable RLS on blog_posts (if not already enabled)
ALTER TABLE blog_posts ENABLE ROW LEVEL SECURITY;

-- Policy: Anyone can view published news
CREATE POLICY IF NOT EXISTS "Anyone can view published news"
ON blog_posts FOR SELECT
USING (status = 'published' AND category = 'Firm News');

-- Policy: Authenticated users can view all news (for admin)
CREATE POLICY IF NOT EXISTS "Authenticated users can view all news"
ON blog_posts FOR SELECT
TO authenticated
USING (category = 'Firm News');

-- Policy: Authenticated users can insert news
CREATE POLICY IF NOT EXISTS "Authenticated users can insert news"
ON blog_posts FOR INSERT
TO authenticated
WITH CHECK (category = 'Firm News');

-- Policy: Authenticated users can update their own news
CREATE POLICY IF NOT EXISTS "Users can update their own news"
ON blog_posts FOR UPDATE
TO authenticated
USING (author_id = auth.uid() AND category = 'Firm News');

-- Policy: Admins can update any news (requires admin role check)
-- Note: Adjust this based on your role system
CREATE POLICY IF NOT EXISTS "Admins can update any news"
ON blog_posts FOR UPDATE
TO authenticated
USING (
  category = 'Firm News' AND
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- Policy: Users can delete their own news
CREATE POLICY IF NOT EXISTS "Users can delete their own news"
ON blog_posts FOR DELETE
TO authenticated
USING (author_id = auth.uid() AND category = 'Firm News');

-- Policy: Admins can delete any news
CREATE POLICY IF NOT EXISTS "Admins can delete any news"
ON blog_posts FOR DELETE
TO authenticated
USING (
  category = 'Firm News' AND
  EXISTS (
    SELECT 1 FROM profiles
    WHERE profiles.id = auth.uid()
    AND profiles.role = 'admin'
  )
);

-- 9. Create a view for published news (optional, for easier querying)
-- ============================================================================
CREATE OR REPLACE VIEW published_news AS
SELECT 
  id,
  title,
  excerpt,
  content,
  featured_image_url,
  category,
  tags,
  author_id,
  author_name,
  is_featured,
  view_count,
  status,
  created_at,
  updated_at
FROM blog_posts
WHERE status = 'published' AND category = 'Firm News'
ORDER BY created_at DESC;

-- Grant select permission on the view
GRANT SELECT ON published_news TO authenticated;
GRANT SELECT ON published_news TO anon;

-- 10. Create function to get featured news
-- ============================================================================
CREATE OR REPLACE FUNCTION get_featured_news(limit_count INTEGER DEFAULT 3)
RETURNS SETOF blog_posts AS $$
BEGIN
  RETURN QUERY
  SELECT *
  FROM blog_posts
  WHERE status = 'published' 
    AND category = 'Firm News'
    AND is_featured = true
  ORDER BY created_at DESC
  LIMIT limit_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION get_featured_news(INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION get_featured_news(INTEGER) TO anon;

-- 11. Create function to get recent news
-- ============================================================================
CREATE OR REPLACE FUNCTION get_recent_news(
  limit_count INTEGER DEFAULT 10,
  offset_count INTEGER DEFAULT 0
)
RETURNS SETOF blog_posts AS $$
BEGIN
  RETURN QUERY
  SELECT *
  FROM blog_posts
  WHERE status = 'published' 
    AND category = 'Firm News'
  ORDER BY created_at DESC
  LIMIT limit_count
  OFFSET offset_count;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- Grant execute permission
GRANT EXECUTE ON FUNCTION get_recent_news(INTEGER, INTEGER) TO authenticated;
GRANT EXECUTE ON FUNCTION get_recent_news(INTEGER, INTEGER) TO anon;

-- ============================================================================
-- VERIFICATION QUERIES
-- ============================================================================
-- Run these to verify the setup

-- Check if columns exist
SELECT column_name, data_type, is_nullable, column_default
FROM information_schema.columns
WHERE table_name = 'blog_posts'
  AND column_name IN ('view_count', 'is_featured', 'tags');

-- Check if indexes exist
SELECT indexname, indexdef
FROM pg_indexes
WHERE tablename = 'blog_posts'
  AND indexname LIKE '%news%' OR indexname LIKE '%featured%' OR indexname LIKE '%tags%';

-- Check if functions exist
SELECT routine_name, routine_type
FROM information_schema.routines
WHERE routine_name IN ('increment_view_count', 'get_featured_news', 'get_recent_news');

-- Check if view exists
SELECT table_name, table_type
FROM information_schema.tables
WHERE table_name = 'published_news';

-- ============================================================================
-- SAMPLE DATA (Optional - for testing)
-- ============================================================================
-- Uncomment and modify to insert sample news articles

/*
INSERT INTO blog_posts (
  title,
  excerpt,
  content,
  category,
  status,
  is_featured,
  tags,
  author_name,
  featured_image_url
) VALUES
(
  'Firm Celebrates 10 Years of Excellence',
  'A decade of legal excellence and client service',
  '# Celebrating a Milestone\n\nWe are proud to announce that Ogetto, Otachi & Co. Advocates has reached its 10-year anniversary...',
  'Firm News',
  'published',
  true,
  ARRAY['milestone', 'anniversary', 'celebration'],
  'Managing Partner',
  '/assets/news/anniversary.jpg'
),
(
  'New Partner Joins the Firm',
  'We welcome our newest partner to the team',
  '# Welcome to the Team\n\nWe are delighted to announce that [Name] has joined our firm as a partner...',
  'Firm News',
  'published',
  false,
  ARRAY['team', 'partner', 'announcement'],
  'HR Department',
  '/assets/news/new-partner.jpg'
),
(
  'Landmark Victory in Constitutional Case',
  'Our team secures major win in constitutional law',
  '# Historic Legal Victory\n\nOur constitutional law team has achieved a landmark victory...',
  'Firm News',
  'published',
  true,
  ARRAY['victory', 'constitutional law', 'case'],
  'Legal Team',
  '/assets/news/victory.jpg'
);
*/

-- ============================================================================
-- CLEANUP (Optional - only if you need to remove everything)
-- ============================================================================
-- Uncomment to remove all news-related database objects

/*
-- Drop policies
DROP POLICY IF EXISTS "Anyone can view published news" ON blog_posts;
DROP POLICY IF EXISTS "Authenticated users can view all news" ON blog_posts;
DROP POLICY IF EXISTS "Authenticated users can insert news" ON blog_posts;
DROP POLICY IF EXISTS "Users can update their own news" ON blog_posts;
DROP POLICY IF EXISTS "Admins can update any news" ON blog_posts;
DROP POLICY IF EXISTS "Users can delete their own news" ON blog_posts;
DROP POLICY IF EXISTS "Admins can delete any news" ON blog_posts;

-- Drop functions
DROP FUNCTION IF EXISTS increment_view_count(UUID);
DROP FUNCTION IF EXISTS get_featured_news(INTEGER);
DROP FUNCTION IF EXISTS get_recent_news(INTEGER, INTEGER);

-- Drop view
DROP VIEW IF EXISTS published_news;

-- Drop indexes
DROP INDEX IF EXISTS idx_blog_posts_view_count;
DROP INDEX IF EXISTS idx_blog_posts_is_featured;
DROP INDEX IF EXISTS idx_blog_posts_tags;
DROP INDEX IF EXISTS idx_blog_posts_category;
DROP INDEX IF EXISTS idx_blog_posts_news;

-- Remove columns (careful - this will delete data!)
-- ALTER TABLE blog_posts DROP COLUMN IF EXISTS view_count;
-- ALTER TABLE blog_posts DROP COLUMN IF EXISTS is_featured;
-- ALTER TABLE blog_posts DROP COLUMN IF EXISTS tags;
*/

-- ============================================================================
-- END OF SETUP SCRIPT
-- ============================================================================
