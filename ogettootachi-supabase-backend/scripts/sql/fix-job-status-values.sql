-- Fix job posting status values to match UI expectations
-- This script updates the status values to be consistent across the application

-- Update 'published' status to 'active' for jobs that should be visible
UPDATE job_postings 
SET status = 'active' 
WHERE status = 'published';

-- Verify the changes
SELECT 
  id,
  title,
  status,
  created_at
FROM job_postings 
ORDER BY created_at DESC;

-- Show status distribution
SELECT 
  status,
  COUNT(*) as count
FROM job_postings 
GROUP BY status
ORDER BY status;
