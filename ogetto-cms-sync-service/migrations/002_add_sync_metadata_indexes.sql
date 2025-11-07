-- Migration: Add performance indexes to sync_metadata table
-- Description: Creates indexes for performance optimization on hygraph_id and entity_type fields
-- Date: 2023-11-01

-- Index for hygraph_id lookups (most common query pattern)
CREATE INDEX IF NOT EXISTS idx_sync_metadata_hygraph_id 
ON sync_metadata(hygraph_id);

-- Index for entity_type filtering
CREATE INDEX IF NOT EXISTS idx_sync_metadata_entity_type 
ON sync_metadata(entity_type);

-- Composite index for hygraph_id + entity_type (already unique constraint covers this)
-- But adding for explicit query optimization
CREATE INDEX IF NOT EXISTS idx_sync_metadata_hygraph_entity 
ON sync_metadata(hygraph_id, entity_type);

-- Index for sync_status filtering (for monitoring and conflict resolution)
CREATE INDEX IF NOT EXISTS idx_sync_metadata_sync_status 
ON sync_metadata(sync_status);

-- Index for last_synced_at for time-based queries
CREATE INDEX IF NOT EXISTS idx_sync_metadata_last_synced 
ON sync_metadata(last_synced_at);

-- Composite index for status + entity_type (common admin queries)
CREATE INDEX IF NOT EXISTS idx_sync_metadata_status_entity 
ON sync_metadata(sync_status, entity_type);

-- Add comments for documentation
COMMENT ON INDEX idx_sync_metadata_hygraph_id IS 'Optimizes lookups by Hygraph ID';
COMMENT ON INDEX idx_sync_metadata_entity_type IS 'Optimizes filtering by entity type';
COMMENT ON INDEX idx_sync_metadata_hygraph_entity IS 'Optimizes composite hygraph_id + entity_type queries';
COMMENT ON INDEX idx_sync_metadata_sync_status IS 'Optimizes filtering by sync status';
COMMENT ON INDEX idx_sync_metadata_last_synced IS 'Optimizes time-based sync queries';
COMMENT ON INDEX idx_sync_metadata_status_entity IS 'Optimizes admin queries by status and entity type';

-- Rollback instructions (commented):
-- DROP INDEX IF EXISTS idx_sync_metadata_hygraph_id;
-- DROP INDEX IF EXISTS idx_sync_metadata_entity_type;
-- DROP INDEX IF EXISTS idx_sync_metadata_hygraph_entity;
-- DROP INDEX IF EXISTS idx_sync_metadata_sync_status;
-- DROP INDEX IF EXISTS idx_sync_metadata_last_synced;
-- DROP INDEX IF EXISTS idx_sync_metadata_status_entity;