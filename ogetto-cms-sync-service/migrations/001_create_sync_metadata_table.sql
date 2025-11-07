-- Migration: Create sync_metadata table
-- Description: Creates the core table for tracking synchronization between Hygraph and Supabase
-- Date: 2023-11-01

CREATE TABLE IF NOT EXISTS sync_metadata (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hygraph_id TEXT NOT NULL,
  supabase_id UUID,
  entity_type TEXT NOT NULL,
  last_synced_at TIMESTAMPTZ DEFAULT NOW(),
  sync_status TEXT DEFAULT 'synced' CHECK (sync_status IN ('synced', 'pending', 'conflict', 'error')),
  conflict_data JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(hygraph_id, entity_type)
);

-- Add comments for documentation
COMMENT ON TABLE sync_metadata IS 'Tracks synchronization status between Hygraph CMS and Supabase';
COMMENT ON COLUMN sync_metadata.hygraph_id IS 'Unique identifier from Hygraph CMS';
COMMENT ON COLUMN sync_metadata.supabase_id IS 'Corresponding UUID in Supabase';
COMMENT ON COLUMN sync_metadata.entity_type IS 'Type of entity (practice_area, team_member, etc.)';
COMMENT ON COLUMN sync_metadata.sync_status IS 'Current synchronization status';
COMMENT ON COLUMN sync_metadata.conflict_data IS 'JSON data for conflict resolution';

-- Create updated_at trigger function
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
    NEW.updated_at = NOW();
    RETURN NEW;
END;
$$ language 'plpgsql';

-- Create trigger for updated_at
CREATE TRIGGER update_sync_metadata_updated_at 
    BEFORE UPDATE ON sync_metadata 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Rollback instructions (commented):
-- DROP TRIGGER IF EXISTS update_sync_metadata_updated_at ON sync_metadata;
-- DROP FUNCTION IF EXISTS update_updated_at_column();
-- DROP TABLE IF EXISTS sync_metadata;