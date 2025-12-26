-- Safe fix for firm_information table
-- This adds missing columns and data without breaking existing structure

-- Step 1: Add missing columns if they don't exist
DO $$ 
BEGIN
  -- Add hygraph_id if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'firm_information' AND column_name = 'hygraph_id'
  ) THEN
    ALTER TABLE firm_information ADD COLUMN hygraph_id TEXT;
    RAISE NOTICE 'Added hygraph_id column';
  ELSE
    RAISE NOTICE 'hygraph_id column already exists';
  END IF;
  
  -- Add last_synced_at if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'firm_information' AND column_name = 'last_synced_at'
  ) THEN
    ALTER TABLE firm_information ADD COLUMN last_synced_at TIMESTAMPTZ;
    RAISE NOTICE 'Added last_synced_at column';
  ELSE
    RAISE NOTICE 'last_synced_at column already exists';
  END IF;
  
  -- Add sync_status if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'firm_information' AND column_name = 'sync_status'
  ) THEN
    ALTER TABLE firm_information ADD COLUMN sync_status TEXT DEFAULT 'pending';
    RAISE NOTICE 'Added sync_status column';
  ELSE
    RAISE NOTICE 'sync_status column already exists';
  END IF;
  
  -- Add sync_error if missing
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns 
    WHERE table_name = 'firm_information' AND column_name = 'sync_error'
  ) THEN
    ALTER TABLE firm_information ADD COLUMN sync_error TEXT;
    RAISE NOTICE 'Added sync_error column';
  ELSE
    RAISE NOTICE 'sync_error column already exists';
  END IF;
END $$;

-- Step 2: Create indexes if they don't exist
CREATE INDEX IF NOT EXISTS idx_firm_information_key ON firm_information(key);
CREATE INDEX IF NOT EXISTS idx_firm_information_hygraph_id ON firm_information(hygraph_id);

-- Step 3: Ensure RLS is enabled
ALTER TABLE firm_information ENABLE ROW LEVEL SECURITY;

-- Step 4: Drop and recreate policies (safe to do)
DROP POLICY IF EXISTS "Allow public read access to firm information" ON firm_information;
DROP POLICY IF EXISTS "Allow authenticated users to update firm information" ON firm_information;
DROP POLICY IF EXISTS "Allow authenticated users to insert firm information" ON firm_information;

CREATE POLICY "Allow public read access to firm information"
  ON firm_information
  FOR SELECT
  TO public
  USING (true);

CREATE POLICY "Allow authenticated users to update firm information"
  ON firm_information
  FOR UPDATE
  TO authenticated
  USING (true)
  WITH CHECK (true);

CREATE POLICY "Allow authenticated users to insert firm information"
  ON firm_information
  FOR INSERT
  TO authenticated
  WITH CHECK (true);

-- Step 5: Create or replace trigger function
CREATE OR REPLACE FUNCTION update_firm_information_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS firm_information_updated_at ON firm_information;

CREATE TRIGGER firm_information_updated_at
  BEFORE UPDATE ON firm_information
  FOR EACH ROW
  EXECUTE FUNCTION update_firm_information_updated_at();

-- Step 6: Insert default data (only if rows don't exist)
INSERT INTO firm_information (key, content, version) 
VALUES 
  ('contact', '{"email": "info@ootlaw.co.ke", "primaryPhone": "+254 722444480", "secondaryPhone": "+254 722444482"}'::jsonb, 1),
  ('address', '{"street": "Ogetto Otachi & Co. Advocates", "city": "Nairobi", "country": "Kenya"}'::jsonb, 1),
  ('hours', '{"weekdays": "Monday - Friday: 9:00 AM - 5:00 PM", "weekend": "Closed"}'::jsonb, 1),
  ('about', '{"description": "Leading law firm in Kenya providing comprehensive legal services"}'::jsonb, 1),
  ('social', '{"twitter": "", "linkedin": "", "facebook": ""}'::jsonb, 1)
ON CONFLICT (key) DO NOTHING;

-- Step 7: Show results
SELECT 
  key, 
  version, 
  CASE 
    WHEN content IS NOT NULL THEN 'Has content'
    ELSE 'No content'
  END as content_status,
  created_at,
  updated_at
FROM firm_information
ORDER BY key;

-- Success message
DO $$
BEGIN
  RAISE NOTICE '✅ firm_information table fixed successfully!';
  RAISE NOTICE 'Run check-firm-info-table.sql to verify the structure';
END $$;
