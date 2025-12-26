-- Complete Phone Number Update Script
-- Run this in Supabase Dashboard SQL Editor to update all phone numbers

-- 1. Update contact information with ONLY the two correct phone numbers
UPDATE firm_information
SET content = jsonb_build_object(
  'email', 'info@ootlaw.co.ke',
  'primaryPhone', '+254 722444480',
  'secondaryPhone', '+254 722444482'
)
WHERE key = 'contact';

-- 2. Update hours information (remove emergency contact if it exists)
UPDATE firm_information
SET content = jsonb_build_object(
  'weekdays', '8:00 AM - 5:00 PM',
  'saturday', 'Closed',
  'sunday', 'Closed'
)
WHERE key = 'hours';

-- 3. Verify all updates
SELECT 
  key,
  content,
  updated_at
FROM firm_information
WHERE key IN ('contact', 'hours')
ORDER BY key;

-- Expected results:
-- contact: {"email": "info@ootlaw.co.ke", "primaryPhone": "+254 722444480", "secondaryPhone": "+254 722444482"}
-- hours: {"weekdays": "8:00 AM - 6:00 PM", "saturday": "Closed", "sunday": "Closed"}
