-- Update phone numbers in firm_information table
-- Run this in Supabase Dashboard SQL Editor

-- Update contact information with correct phone numbers
UPDATE firm_information
SET content = jsonb_build_object(
  'email', 'info@ootlaw.co.ke',
  'primaryPhone', '+254 722444480',
  'secondaryPhone', '+254 722444482'
)
WHERE key = 'contact';

-- Update hours to remove emergency contact if it exists
UPDATE firm_information
SET content = content - 'emergencyContact'
WHERE key = 'hours';

-- Verify the updates
SELECT key, content
FROM firm_information
WHERE key IN ('contact', 'hours')
ORDER BY key;
