-- Add sync-related columns to appointments table for dual storage sync
-- These columns track synchronization status with Hygraph CMS

-- Add last_synced_at column
ALTER TABLE appointments 
ADD COLUMN IF NOT EXISTS last_synced_at TIMESTAMPTZ;

-- Add sync_status column
ALTER TABLE appointments 
ADD COLUMN IF NOT EXISTS sync_status TEXT DEFAULT 'pending';

-- Add hygraph_id column to store the Hygraph record ID
ALTER TABLE appointments 
ADD COLUMN IF NOT EXISTS hygraph_id TEXT;

-- Create index for sync status queries
CREATE INDEX IF NOT EXISTS idx_appointments_sync_status ON appointments(sync_status);

-- Create index for last_synced_at queries
CREATE INDEX IF NOT EXISTS idx_appointments_last_synced_at ON appointments(last_synced_at);

-- Refresh the schema cache
NOTIFY pgrst, 'reload schema';

COMMENT ON COLUMN appointments.last_synced_at IS 'Timestamp of last successful sync to Hygraph';
COMMENT ON COLUMN appointments.sync_status IS 'Current sync status: pending, synced, failed';
COMMENT ON COLUMN appointments.hygraph_id IS 'Corresponding record ID in Hygraph CMS';
