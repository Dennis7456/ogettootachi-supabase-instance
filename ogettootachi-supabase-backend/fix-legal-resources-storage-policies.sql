-- Fix legal-resources-documents storage policies
-- This script ensures all necessary policies are created for file uploads

-- ===========================================
-- DROP EXISTING POLICIES (if any)
-- ===========================================
DROP POLICY IF EXISTS "Allow authenticated users to upload legal resource documents" ON storage.objects;
DROP POLICY IF EXISTS "Allow public read access to legal resource documents" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to read legal resource documents" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to update legal resource documents" ON storage.objects;
DROP POLICY IF EXISTS "Allow authenticated users to delete legal resource documents" ON storage.objects;

-- ===========================================
-- CREATE STORAGE POLICIES
-- ===========================================

-- 1. INSERT policy - Allow authenticated users to upload legal resource documents
CREATE POLICY "Allow authenticated users to upload legal resource documents"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'legal-resources-documents'
  AND auth.role() = 'authenticated'
);

-- 2. SELECT policy - Allow public read access to legal resource documents
CREATE POLICY "Allow public read access to legal resource documents"
ON storage.objects
FOR SELECT
TO anon
USING (bucket_id = 'legal-resources-documents');

-- 3. SELECT policy - Allow authenticated users to read legal resource documents
CREATE POLICY "Allow authenticated users to read legal resource documents"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'legal-resources-documents');

-- 4. UPDATE policy - Allow authenticated users to update legal resource documents
CREATE POLICY "Allow authenticated users to update legal resource documents"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'legal-resources-documents'
  AND auth.role() = 'authenticated'
)
WITH CHECK (
  bucket_id = 'legal-resources-documents'
  AND auth.role() = 'authenticated'
);

-- 5. DELETE policy - Allow authenticated users to delete legal resource documents
CREATE POLICY "Allow authenticated users to delete legal resource documents"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'legal-resources-documents'
  AND auth.role() = 'authenticated'
);

-- ===========================================
-- VERIFICATION
-- ===========================================

-- Check if policies were created successfully
SELECT 
  policyname, 
  permissive, 
  roles, 
  cmd
FROM pg_policies 
WHERE tablename = 'objects' 
AND schemaname = 'storage'
AND policyname LIKE '%legal%'
ORDER BY policyname;

-- Check bucket configuration
SELECT 
  id, 
  name, 
  public, 
  file_size_limit
FROM storage.buckets 
WHERE name = 'legal-resources-documents';
