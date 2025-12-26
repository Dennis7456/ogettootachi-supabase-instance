-- Verify phone numbers in database
-- Run this to check if the update worked

SELECT 
  key,
  content,
  content->>'email' as email,
  content->>'primaryPhone' as primary_phone,
  content->>'secondaryPhone' as secondary_phone,
  updated_at
FROM firm_information
WHERE key = 'contact';

-- Check hours
SELECT 
  key,
  content,
  content->>'weekdays' as weekdays,
  content->>'saturday' as saturday,
  updated_at
FROM firm_information
WHERE key = 'hours';

-- Check for any old phone number fields
SELECT 
  key,
  content,
  CASE 
    WHEN content ? 'phone' THEN 'Has old phone field'
    WHEN content ? 'mobilePhone1' THEN 'Has mobilePhone1'
    WHEN content ? 'mobilePhone2' THEN 'Has mobilePhone2'
    WHEN content ? 'emergencyContact' THEN 'Has emergencyContact'
    ELSE 'Clean'
  END as status
FROM firm_information
WHERE key IN ('contact', 'hours');
