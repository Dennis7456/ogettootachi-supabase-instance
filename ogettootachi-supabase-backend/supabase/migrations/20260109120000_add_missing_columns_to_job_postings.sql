-- Add missing columns to job_postings table
-- The frontend is sending published_at and expires_at columns that don't exist

-- Add published_at column (for tracking when a job posting was published)
ALTER TABLE job_postings 
ADD COLUMN IF NOT EXISTS published_at TIMESTAMP WITH TIME ZONE;

-- Add expires_at column (alternative to application_deadline for job expiration)
ALTER TABLE job_postings 
ADD COLUMN IF NOT EXISTS expires_at TIMESTAMP WITH TIME ZONE;

-- Create index on expires_at for efficient queries
CREATE INDEX IF NOT EXISTS idx_job_postings_expires_at ON job_postings(expires_at);

-- Create index on published_at for efficient queries
CREATE INDEX IF NOT EXISTS idx_job_postings_published_at ON job_postings(published_at);

-- Notify PostgREST to reload schema cache
NOTIFY pgrst, 'reload schema';
