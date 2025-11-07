-- Migration: Enhance existing practice_areas table for Hygraph integration
-- Description: Adds Hygraph integration columns to existing practice_areas table
-- Date: 2023-11-01
-- Note: This migration works with the existing practice_areas table structure

-- Ensure practice_areas table exists (it should already exist)
CREATE TABLE IF NOT EXISTS practice_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR NOT NULL,
  description TEXT,
  is_active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  created_by UUID
);

-- Add hygraph_id column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'practice_areas' AND column_name = 'hygraph_id'
  ) THEN
    ALTER TABLE practice_areas ADD COLUMN hygraph_id TEXT UNIQUE;
    COMMENT ON COLUMN practice_areas.hygraph_id IS 'Unique identifier from Hygraph CMS';
  END IF;
END $$;

-- Add slug column if it doesn't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'practice_areas' AND column_name = 'slug'
  ) THEN
    ALTER TABLE practice_areas ADD COLUMN slug TEXT UNIQUE;
    COMMENT ON COLUMN practice_areas.slug IS 'URL-friendly identifier';
  END IF;
END $$;

-- Add other Hygraph-related columns if they don't exist
DO $$ 
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'practice_areas' AND column_name = 'short_description'
  ) THEN
    ALTER TABLE practice_areas ADD COLUMN short_description TEXT;
    COMMENT ON COLUMN practice_areas.short_description IS 'Brief summary for listings';
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'practice_areas' AND column_name = 'icon_url'
  ) THEN
    ALTER TABLE practice_areas ADD COLUMN icon_url TEXT;
    COMMENT ON COLUMN practice_areas.icon_url IS 'URL to practice area icon/image';
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'practice_areas' AND column_name = 'featured'
  ) THEN
    ALTER TABLE practice_areas ADD COLUMN featured BOOLEAN DEFAULT false;
    COMMENT ON COLUMN practice_areas.featured IS 'Whether to feature prominently on website';
  END IF;
  
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'practice_areas' AND column_name = 'display_order'
  ) THEN
    ALTER TABLE practice_areas ADD COLUMN display_order INTEGER DEFAULT 0;
    COMMENT ON COLUMN practice_areas.display_order IS 'Sort order for display (lower = first)';
  END IF;
END $$;

-- Add table comment
COMMENT ON TABLE practice_areas IS 'Practice areas synchronized from Hygraph CMS';

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_practice_areas_hygraph_id 
ON practice_areas(hygraph_id);

CREATE INDEX IF NOT EXISTS idx_practice_areas_slug 
ON practice_areas(slug);

CREATE INDEX IF NOT EXISTS idx_practice_areas_active 
ON practice_areas(is_active) WHERE is_active = true;

CREATE INDEX IF NOT EXISTS idx_practice_areas_featured 
ON practice_areas(featured) WHERE featured = true;

CREATE INDEX IF NOT EXISTS idx_practice_areas_display_order 
ON practice_areas(display_order, title);

-- Create updated_at trigger if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_trigger 
    WHERE tgname = 'update_practice_areas_updated_at'
  ) THEN
    CREATE TRIGGER update_practice_areas_updated_at 
      BEFORE UPDATE ON practice_areas 
      FOR EACH ROW 
      EXECUTE FUNCTION update_updated_at_column();
  END IF;
END $$;

-- Insert sync metadata entry for practice areas
INSERT INTO sync_metadata (hygraph_id, entity_type, sync_status) 
VALUES ('practice_areas_entity', 'practice_area', 'synced')
ON CONFLICT (hygraph_id, entity_type) DO NOTHING;

-- Create function to prevent deletion of practice areas with active relationships
CREATE OR REPLACE FUNCTION prevent_practice_area_deletion()
RETURNS TRIGGER AS $$
BEGIN
  -- Check for active appointments
  IF EXISTS (
    SELECT 1 FROM appointments 
    WHERE practice_area_id = OLD.id 
    AND status NOT IN ('cancelled', 'completed')
  ) THEN
    RAISE EXCEPTION 'Cannot delete practice area with active appointments';
  END IF;
  
  -- Check for active contact messages
  IF EXISTS (
    SELECT 1 FROM contact_messages 
    WHERE practice_area_id = OLD.id 
    AND status NOT IN ('closed', 'resolved')
  ) THEN
    RAISE EXCEPTION 'Cannot delete practice area with unresolved contact messages';
  END IF;
  
  RETURN OLD;
END;
$$ LANGUAGE plpgsql;

-- Create deletion prevention trigger (will be enabled after other tables are created)
-- CREATE TRIGGER prevent_practice_area_deletion_trigger
--     BEFORE DELETE ON practice_areas
--     FOR EACH ROW
--     EXECUTE FUNCTION prevent_practice_area_deletion();

-- Rollback instructions (commented):
-- DROP TRIGGER IF EXISTS prevent_practice_area_deletion_trigger ON practice_areas;
-- DROP FUNCTION IF EXISTS prevent_practice_area_deletion();
-- DROP TRIGGER IF EXISTS update_practice_areas_updated_at ON practice_areas;
-- DROP INDEX IF EXISTS idx_practice_areas_hygraph_id;
-- DROP INDEX IF EXISTS idx_practice_areas_slug;
-- DROP INDEX IF EXISTS idx_practice_areas_active;
-- DROP INDEX IF EXISTS idx_practice_areas_featured;
-- DROP INDEX IF EXISTS idx_practice_areas_display_order;
-- DELETE FROM sync_metadata WHERE hygraph_id = 'practice_areas_entity' AND entity_type = 'practice_area';
-- DROP TABLE IF EXISTS practice_areas;