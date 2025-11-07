-- Migration: Enhance user interaction tables for Hygraph integration
-- Description: Adds missing columns to existing contact_messages, appointments, and job_applications tables
-- Date: 2023-11-01
-- Note: This migration works with existing tables and only adds missing columns

-- Ensure tables exist (they should already exist)
CREATE TABLE IF NOT EXISTS contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name TEXT,
  last_name TEXT,
  email TEXT,
  message TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name TEXT,
  client_email TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS job_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  applicant_name TEXT,
  applicant_email TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Add missing columns to contact_messages if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'contact_messages' AND column_name = 'practice_area_id') THEN
    ALTER TABLE contact_messages ADD COLUMN practice_area_id UUID REFERENCES practice_areas(id) ON DELETE SET NULL;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'contact_messages' AND column_name = 'assigned_to') THEN
    ALTER TABLE contact_messages ADD COLUMN assigned_to UUID REFERENCES team_members(id) ON DELETE SET NULL;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'contact_messages' AND column_name = 'status') THEN
    ALTER TABLE contact_messages ADD COLUMN status TEXT DEFAULT 'new';
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'contact_messages' AND column_name = 'priority') THEN
    ALTER TABLE contact_messages ADD COLUMN priority TEXT DEFAULT 'normal';
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'contact_messages' AND column_name = 'source') THEN
    ALTER TABLE contact_messages ADD COLUMN source TEXT DEFAULT 'website';
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'contact_messages' AND column_name = 'notes') THEN
    ALTER TABLE contact_messages ADD COLUMN notes TEXT;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'contact_messages' AND column_name = 'responded_at') THEN
    ALTER TABLE contact_messages ADD COLUMN responded_at TIMESTAMPTZ;
  END IF;
END $$;

-- Add missing columns to appointments if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'appointments' AND column_name = 'practice_area_id') THEN
    ALTER TABLE appointments ADD COLUMN practice_area_id UUID REFERENCES practice_areas(id) ON DELETE SET NULL;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'appointments' AND column_name = 'team_member_id') THEN
    ALTER TABLE appointments ADD COLUMN team_member_id UUID REFERENCES team_members(id) ON DELETE SET NULL;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'appointments' AND column_name = 'status') THEN
    ALTER TABLE appointments ADD COLUMN status TEXT DEFAULT 'pending';
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'appointments' AND column_name = 'confirmed_at') THEN
    ALTER TABLE appointments ADD COLUMN confirmed_at TIMESTAMPTZ;
  END IF;
END $$;

-- Add missing columns to job_applications if they don't exist
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'job_applications' AND column_name = 'job_posting_hygraph_id') THEN
    ALTER TABLE job_applications ADD COLUMN job_posting_hygraph_id TEXT;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'job_applications' AND column_name = 'status') THEN
    ALTER TABLE job_applications ADD COLUMN status TEXT DEFAULT 'submitted';
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'job_applications' AND column_name = 'reviewed_by') THEN
    ALTER TABLE job_applications ADD COLUMN reviewed_by UUID REFERENCES team_members(id) ON DELETE SET NULL;
  END IF;
  
  IF NOT EXISTS (SELECT 1 FROM information_schema.columns WHERE table_name = 'job_applications' AND column_name = 'reviewed_at') THEN
    ALTER TABLE job_applications ADD COLUMN reviewed_at TIMESTAMPTZ;
  END IF;
END $$;

-- Create indexes for performance (if they don't exist)
CREATE INDEX IF NOT EXISTS idx_contact_messages_practice_area ON contact_messages(practice_area_id);
CREATE INDEX IF NOT EXISTS idx_contact_messages_assigned_to ON contact_messages(assigned_to);
CREATE INDEX IF NOT EXISTS idx_contact_messages_status ON contact_messages(status);
CREATE INDEX IF NOT EXISTS idx_contact_messages_created_at ON contact_messages(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_appointments_practice_area ON appointments(practice_area_id);
CREATE INDEX IF NOT EXISTS idx_appointments_team_member ON appointments(team_member_id);
CREATE INDEX IF NOT EXISTS idx_appointments_status ON appointments(status);
CREATE INDEX IF NOT EXISTS idx_appointments_created_at ON appointments(created_at DESC);

CREATE INDEX IF NOT EXISTS idx_job_applications_hygraph_id ON job_applications(job_posting_hygraph_id);
CREATE INDEX IF NOT EXISTS idx_job_applications_status ON job_applications(status);
CREATE INDEX IF NOT EXISTS idx_job_applications_reviewed_by ON job_applications(reviewed_by);
CREATE INDEX IF NOT EXISTS idx_job_applications_created_at ON job_applications(created_at DESC);

-- Add table comments
COMMENT ON TABLE contact_messages IS 'Contact form submissions and inquiries from website visitors';
COMMENT ON TABLE appointments IS 'Appointment bookings with practice areas and team members';
COMMENT ON TABLE job_applications IS 'Job applications linked to Hygraph job postings';

-- Rollback instructions (commented):
-- DROP INDEX IF EXISTS idx_job_applications_created_at;
-- DROP INDEX IF EXISTS idx_job_applications_reviewed_by;
-- DROP INDEX IF EXISTS idx_job_applications_status;
-- DROP INDEX IF EXISTS idx_job_applications_hygraph_id;
-- DROP INDEX IF EXISTS idx_appointments_created_at;
-- DROP INDEX IF EXISTS idx_appointments_status;
-- DROP INDEX IF EXISTS idx_appointments_team_member;
-- DROP INDEX IF EXISTS idx_appointments_practice_area;
-- DROP INDEX IF EXISTS idx_contact_messages_created_at;
-- DROP INDEX IF EXISTS idx_contact_messages_status;
-- DROP INDEX IF EXISTS idx_contact_messages_assigned_to;
-- DROP INDEX IF EXISTS idx_contact_messages_practice_area;
