-- ============================================================================
-- FIX RLS AND ADD MISSING COLUMNS
-- ============================================================================

-- Fix 1: Add missing columns to existing tables
ALTER TABLE practice_areas ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'published';
ALTER TABLE practice_areas ADD COLUMN IF NOT EXISTS display_order INTEGER DEFAULT 0;

ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'published';
ALTER TABLE blog_posts ADD COLUMN IF NOT EXISTS published_at TIMESTAMPTZ;

-- Fix 2: Drop and recreate RLS policies for firm_information to allow public read
DROP POLICY IF EXISTS "Allow public read access to firm information" ON firm_information;
CREATE POLICY "Allow public read access to firm information"
  ON firm_information FOR SELECT
  TO anon, authenticated
  USING (true);

-- Fix 3: Add admin write policy
DROP POLICY IF EXISTS "Allow admin full access to firm information" ON firm_information;
CREATE POLICY "Allow admin full access to firm information"
  ON firm_information FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

-- Fix 4: Create indexes on new columns
CREATE INDEX IF NOT EXISTS idx_practice_areas_status ON practice_areas(status);
CREATE INDEX IF NOT EXISTS idx_practice_areas_display_order ON practice_areas(display_order);
CREATE INDEX IF NOT EXISTS idx_blog_posts_status ON blog_posts(status);
CREATE INDEX IF NOT EXISTS idx_blog_posts_published_at ON blog_posts(published_at DESC);

-- Verification
SELECT 'Fixed! Check results:' as status;

SELECT 'practice_areas columns:' as info;
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'practice_areas' 
  AND column_name IN ('status', 'display_order');

SELECT 'blog_posts columns:' as info;
SELECT column_name, data_type 
FROM information_schema.columns 
WHERE table_name = 'blog_posts' 
  AND column_name IN ('status', 'published_at');

SELECT 'firm_information policies:' as info;
SELECT policyname, cmd, roles 
FROM pg_policies 
WHERE tablename = 'firm_information';
