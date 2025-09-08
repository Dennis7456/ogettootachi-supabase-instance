-- Create legal-resources-documents storage bucket and policies
-- This script sets up the complete storage infrastructure for legal resources

-- ===========================================
-- CREATE STORAGE BUCKET
-- ===========================================

-- Create the legal-resources-documents bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'legal-resources-documents',
  'legal-resources-documents',
  true,
  10485760, -- 10MB in bytes
  ARRAY[
    'application/pdf',
    'application/msword',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    'application/vnd.ms-excel',
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'application/vnd.ms-powerpoint',
    'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    'text/plain',
    'application/rtf'
  ]
)
ON CONFLICT (id) DO UPDATE SET
  public = EXCLUDED.public,
  file_size_limit = EXCLUDED.file_size_limit,
  allowed_mime_types = EXCLUDED.allowed_mime_types;

-- ===========================================
-- STORAGE POLICIES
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
-- VERIFICATION QUERIES
-- ===========================================

-- Check if the bucket was created successfully
SELECT 
  id, 
  name, 
  public, 
  file_size_limit, 
  allowed_mime_types,
  created_at
FROM storage.buckets 
WHERE name = 'legal-resources-documents';

-- Check if all policies were created successfully
SELECT 
  policyname, 
  permissive, 
  roles, 
  cmd, 
  qual 
FROM pg_policies 
WHERE tablename = 'objects' 
AND schemaname = 'storage'
AND policyname LIKE '%legal%'
ORDER BY policyname;

-- Check all storage buckets
SELECT 
  id, 
  name, 
  public, 
  file_size_limit,
  created_at
FROM storage.buckets 
ORDER BY created_at;
