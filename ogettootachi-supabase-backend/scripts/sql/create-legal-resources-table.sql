-- Create Legal Resources Table and Policies
-- This script creates a dedicated table for legal resources, separate from blog documents

-- ===========================================
-- 1. CREATE LEGAL_RESOURCES TABLE
-- ===========================================

CREATE TABLE IF NOT EXISTS legal_resources (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  file_name TEXT NOT NULL,
  file_url TEXT NOT NULL,
  file_type TEXT NOT NULL,
  file_size BIGINT NOT NULL,
  title TEXT,
  description TEXT,
  category TEXT DEFAULT 'Legal Resources - Documents',
  is_public BOOLEAN DEFAULT true,
  author_id UUID REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- ===========================================
-- 2. CREATE INDEXES
-- ===========================================

-- Index for faster queries
CREATE INDEX IF NOT EXISTS idx_legal_resources_author_id ON legal_resources(author_id);
CREATE INDEX IF NOT EXISTS idx_legal_resources_category ON legal_resources(category);
CREATE INDEX IF NOT EXISTS idx_legal_resources_created_at ON legal_resources(created_at);
CREATE INDEX IF NOT EXISTS idx_legal_resources_is_public ON legal_resources(is_public);

-- ===========================================
-- 3. ENABLE ROW LEVEL SECURITY
-- ===========================================

ALTER TABLE legal_resources ENABLE ROW LEVEL SECURITY;

-- ===========================================
-- 4. CREATE RLS POLICIES
-- ===========================================

-- Policy 1: Allow authenticated users to insert legal resources
CREATE POLICY "Allow authenticated users to insert legal resources"
ON legal_resources
FOR INSERT
TO authenticated
WITH CHECK (auth.role() = 'authenticated');

-- Policy 2: Allow public read access to public legal resources
CREATE POLICY "Allow public read access to public legal resources"
ON legal_resources
FOR SELECT
TO anon
USING (is_public = true);

-- Policy 3: Allow authenticated users to read all legal resources
CREATE POLICY "Allow authenticated users to read legal resources"
ON legal_resources
FOR SELECT
TO authenticated
USING (auth.role() = 'authenticated');

-- Policy 4: Allow users to update their own legal resources
CREATE POLICY "Allow users to update their own legal resources"
ON legal_resources
FOR UPDATE
TO authenticated
USING (
  auth.role() = 'authenticated' AND
  (author_id = auth.uid() OR 
   EXISTS (
     SELECT 1 FROM profiles 
     WHERE profiles.id = auth.uid() 
     AND profiles.role = 'admin'
   ))
);

-- Policy 5: Allow users to delete their own legal resources
CREATE POLICY "Allow users to delete their own legal resources"
ON legal_resources
FOR DELETE
TO authenticated
USING (
  auth.role() = 'authenticated' AND
  (author_id = auth.uid() OR 
   EXISTS (
     SELECT 1 FROM profiles 
     WHERE profiles.id = auth.uid() 
     AND profiles.role = 'admin'
   ))
);

-- ===========================================
-- 5. CREATE UPDATED_AT TRIGGER
-- ===========================================

-- Function to update updated_at timestamp
CREATE OR REPLACE FUNCTION update_legal_resources_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Trigger to automatically update updated_at
CREATE TRIGGER update_legal_resources_updated_at
  BEFORE UPDATE ON legal_resources
  FOR EACH ROW
  EXECUTE FUNCTION update_legal_resources_updated_at();

-- ===========================================
-- 6. VERIFICATION QUERIES
-- ===========================================

-- Check if table was created successfully
SELECT 
  table_name, 
  column_name, 
  data_type, 
  is_nullable
FROM information_schema.columns 
WHERE table_name = 'legal_resources' 
AND table_schema = 'public'
ORDER BY ordinal_position;

-- Check if policies were created
SELECT 
  policyname, 
  permissive, 
  roles, 
  cmd
FROM pg_policies 
WHERE tablename = 'legal_resources' 
AND schemaname = 'public'
ORDER BY policyname;

-- Check if indexes were created
SELECT 
  indexname, 
  indexdef
FROM pg_indexes 
WHERE tablename = 'legal_resources'
ORDER BY indexname;
