-- Add missing columns to practice_areas table to match frontend expectations
-- The frontend uses: name, slug, description, icon, display_order, status
-- The database has: title, description, is_active

-- Add name column (frontend expects 'name' instead of 'title')
ALTER TABLE practice_areas ADD COLUMN IF NOT EXISTS name TEXT;

-- Copy existing title values to name
UPDATE practice_areas SET name = title WHERE name IS NULL;

-- Add slug column
ALTER TABLE practice_areas ADD COLUMN IF NOT EXISTS slug TEXT;

-- Generate slugs from title for existing records
UPDATE practice_areas 
SET slug = LOWER(REGEXP_REPLACE(COALESCE(title, name, ''), '[^a-zA-Z0-9]+', '-', 'g'))
WHERE slug IS NULL;

-- Add icon column
ALTER TABLE practice_areas ADD COLUMN IF NOT EXISTS icon TEXT;

-- Add display_order column
ALTER TABLE practice_areas ADD COLUMN IF NOT EXISTS display_order INTEGER DEFAULT 0;

-- Add status column (frontend uses 'published'/'draft' instead of is_active boolean)
ALTER TABLE practice_areas ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'published';

-- Sync status with is_active for existing records
UPDATE practice_areas 
SET status = CASE WHEN is_active = true THEN 'published' ELSE 'draft' END
WHERE status IS NULL OR status = 'published';

-- Add sync columns for dual storage
ALTER TABLE practice_areas ADD COLUMN IF NOT EXISTS sync_status TEXT DEFAULT 'pending';
ALTER TABLE practice_areas ADD COLUMN IF NOT EXISTS last_synced_at TIMESTAMPTZ;
ALTER TABLE practice_areas ADD COLUMN IF NOT EXISTS hygraph_id TEXT;

-- Create index on slug for faster lookups
CREATE INDEX IF NOT EXISTS idx_practice_areas_slug ON practice_areas(slug);
CREATE INDEX IF NOT EXISTS idx_practice_areas_status ON practice_areas(status);

-- Add comments for documentation
COMMENT ON COLUMN practice_areas.name IS 'Display name of the practice area';
COMMENT ON COLUMN practice_areas.slug IS 'URL-friendly identifier';
COMMENT ON COLUMN practice_areas.icon IS 'Icon identifier or URL for the practice area';
COMMENT ON COLUMN practice_areas.display_order IS 'Order for displaying practice areas';
COMMENT ON COLUMN practice_areas.status IS 'Publication status: published or draft';
