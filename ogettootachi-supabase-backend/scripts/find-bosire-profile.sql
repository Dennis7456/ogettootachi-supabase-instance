-- Find Bosire Nyamori profile
SELECT 
  id,
  full_name,
  email,
  role,
  is_active,
  created_at,
  updated_at
FROM profiles 
WHERE full_name ILIKE '%Bosire Nyamori%'
   OR full_name ILIKE '%Bosire%'
   OR full_name ILIKE '%Nyamori%'
ORDER BY full_name;