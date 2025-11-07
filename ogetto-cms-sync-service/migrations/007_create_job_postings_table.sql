-- Migration: Enhance job_postings table for Hygraph integration
-- Description: Adds Hygraph integration columns to existing job_postings table
-- Date: 2023-11-07
-- Note: This migration works with the existing job_postings table

-- Ensure job_postings table exists (it should already exist)
CREATE TABLE IF NOT EXISTS job_postings (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  title VARCHAR NOT NULL,
  description TEXT,
  location VARCHAR,
  employment_type VARCHAR,
  status VARCHAR,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add hygraph_id column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'job_postings' AND column_name = 'hygraph_id') THEN
    ALTER TABLE job_postings ADD COLUMN hygraph_id TEXT UNIQUE;
    COMMENT ON COLUMN job_postings.hygraph_id IS 'Reference to job posting in Hygraph CMS (unique identifier)';
  END IF;
END $$;

-- Add practice_area_id column if it doesn't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'job_postings' AND column_name = 'practice_area_id') THEN
    ALTER TABLE job_postings ADD COLUMN practice_area_id UUID REFERENCES practice_areas(id) ON DELETE SET NULL;
    COMMENT ON COLUMN job_postings.practice_area_id IS 'Related practice area (optional)';
  END IF;
END $$;

-- Add application tracking columns if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'job_postings' AND column_name = 'application_count') THEN
    ALTER TABLE job_postings ADD COLUMN application_count INTEGER DEFAULT 0;
    COMMENT ON COLUMN job_postings.application_count IS 'Total number of applications received';
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'job_postings' AND column_name = 'last_application_at') THEN
    ALTER TABLE job_postings ADD COLUMN last_application_at TIMESTAMPTZ;
    COMMENT ON COLUMN job_postings.last_application_at IS 'Timestamp of most recent application';
  END IF;
END $$;

-- Add table comment
COMMENT ON TABLE job_postings IS 'Job postings synchronized from Hygraph CMS with application tracking';

-- Create indexes for job_postings (if they don't exist)
CREATE INDEX IF NOT EXISTS idx_job_postings_hygraph_id ON job_postings(hygraph_id);
CREATE INDEX IF NOT EXISTS idx_job_postings_practice_area ON job_postings(practice_area_id);
CREATE INDEX IF NOT EXISTS idx_job_postings_status ON job_postings(status);
CREATE INDEX IF NOT EXISTS idx_job_postings_employment_type ON job_postings(employment_type);
CREATE INDEX IF NOT EXISTS idx_job_postings_created_at ON job_postings(created_at DESC);

-- Create function to update application count
CREATE OR REPLACE FUNCTION update_job_posting_application_count()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE job_postings
    SET application_count = application_count + 1,
        last_application_at = NEW.created_at
    WHERE hygraph_id = NEW.job_posting_hygraph_id;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to automatically update application count (if it doesn't exist)
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_trigger WHERE tgname = 'update_job_application_count_trigger') THEN
    CREATE TRIGGER update_job_application_count_trigger
      AFTER INSERT ON job_applications
      FOR EACH ROW
      EXECUTE FUNCTION update_job_posting_application_count();
  END IF;
END $$;

-- Rollback instructions (commented):
-- DROP TRIGGER IF EXISTS update_job_application_count_trigger ON job_applications;
-- DROP FUNCTION IF EXISTS update_job_posting_application_count();
-- DROP INDEX IF EXISTS idx_job_postings_created_at;
-- DROP INDEX IF EXISTS idx_job_postings_employment_type;
-- DROP INDEX IF EXISTS idx_job_postings_status;
-- DROP INDEX IF EXISTS idx_job_postings_practice_area;
-- DROP INDEX IF EXISTS idx_job_postings_hygraph_id;
-- ALTER TABLE job_postings DROP COLUMN IF EXISTS last_application_at;
-- ALTER TABLE job_postings DROP COLUMN IF EXISTS application_count;
-- ALTER TABLE job_postings DROP COLUMN IF EXISTS practice_area_id;
-- ALTER TABLE job_postings DROP COLUMN IF EXISTS hygraph_id;
