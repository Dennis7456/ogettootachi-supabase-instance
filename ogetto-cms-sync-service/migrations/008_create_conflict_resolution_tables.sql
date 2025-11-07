-- Migration: Create conflict resolution and audit tables
-- Description: Creates tables for tracking conflict resolution history and audit logs
-- Date: 2024-11-07

-- Conflict resolution history table
CREATE TABLE IF NOT EXISTS conflict_resolutions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  sync_metadata_id UUID REFERENCES sync_metadata(id) ON DELETE CASCADE,
  entity_type TEXT NOT NULL,
  hygraph_id TEXT NOT NULL,
  supabase_id UUID,
  conflict_fields JSONB NOT NULL,
  hygraph_values JSONB NOT NULL,
  supabase_values JSONB NOT NULL,
  resolution_strategy TEXT NOT NULL CHECK (resolution_strategy IN ('hygraph_wins', 'supabase_wins', 'merge', 'manual')),
  field_resolutions JSONB,
  resolved_values JSONB,
  resolved_by TEXT,
  resolved_at TIMESTAMPTZ,
  status TEXT DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'auto_resolved')),
  notes TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Audit log table for all conflict-related actions
CREATE TABLE IF NOT EXISTS conflict_audit_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  conflict_resolution_id UUID REFERENCES conflict_resolutions(id) ON DELETE CASCADE,
  action TEXT NOT NULL CHECK (action IN ('detected', 'reviewed', 'resolved', 'approved', 'rejected', 'reopened')),
  performed_by TEXT NOT NULL,
  previous_state JSONB,
  new_state JSONB,
  notes TEXT,
  ip_address INET,
  user_agent TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Indexes for performance
CREATE INDEX idx_conflict_resolutions_status ON conflict_resolutions(status);
CREATE INDEX idx_conflict_resolutions_entity_type ON conflict_resolutions(entity_type);
CREATE INDEX idx_conflict_resolutions_created_at ON conflict_resolutions(created_at DESC);
CREATE INDEX idx_conflict_resolutions_hygraph_id ON conflict_resolutions(hygraph_id);
CREATE INDEX idx_conflict_audit_logs_conflict_id ON conflict_audit_logs(conflict_resolution_id);
CREATE INDEX idx_conflict_audit_logs_created_at ON conflict_audit_logs(created_at DESC);

-- Comments for documentation
COMMENT ON TABLE conflict_resolutions IS 'Tracks all conflict resolutions with full history';
COMMENT ON TABLE conflict_audit_logs IS 'Audit trail for all conflict-related actions';
COMMENT ON COLUMN conflict_resolutions.resolution_strategy IS 'Strategy used to resolve the conflict';
COMMENT ON COLUMN conflict_resolutions.field_resolutions IS 'Per-field resolution decisions';
COMMENT ON COLUMN conflict_resolutions.resolved_values IS 'Final resolved values after conflict resolution';

-- Trigger for updated_at on conflict_resolutions
CREATE TRIGGER update_conflict_resolutions_updated_at 
    BEFORE UPDATE ON conflict_resolutions 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Rollback instructions (commented):
-- DROP TRIGGER IF EXISTS update_conflict_resolutions_updated_at ON conflict_resolutions;
-- DROP INDEX IF EXISTS idx_conflict_audit_logs_created_at;
-- DROP INDEX IF EXISTS idx_conflict_audit_logs_conflict_id;
-- DROP INDEX IF EXISTS idx_conflict_resolutions_hygraph_id;
-- DROP INDEX IF EXISTS idx_conflict_resolutions_created_at;
-- DROP INDEX IF EXISTS idx_conflict_resolutions_entity_type;
-- DROP INDEX IF EXISTS idx_conflict_resolutions_status;
-- DROP TABLE IF EXISTS conflict_audit_logs;
-- DROP TABLE IF EXISTS conflict_resolutions;
