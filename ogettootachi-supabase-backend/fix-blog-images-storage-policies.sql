-- Fix storage policies for blog-images bucket
-- This script creates the necessary RLS policies for blog image uploads

-- 1. INSERT policy - Allow authenticated users to upload blog images
CREATE POLICY "Allow authenticated users to upload blog images"
ON storage.objects
FOR INSERT
TO authenticated
WITH CHECK (
  bucket_id = 'blog-images'
  AND auth.role() = 'authenticated'
);

-- 2. SELECT policy - Allow public read access to blog images
CREATE POLICY "Allow public read access to blog images"
ON storage.objects
FOR SELECT
TO anon
USING (bucket_id = 'blog-images');

-- 3. SELECT policy - Allow authenticated users to read blog images
CREATE POLICY "Allow authenticated users to read blog images"
ON storage.objects
FOR SELECT
TO authenticated
USING (bucket_id = 'blog-images');

-- 4. UPDATE policy - Allow authenticated users to update blog images
CREATE POLICY "Allow authenticated users to update blog images"
ON storage.objects
FOR UPDATE
TO authenticated
USING (
  bucket_id = 'blog-images'
  AND auth.role() = 'authenticated'
)
WITH CHECK (
  bucket_id = 'blog-images'
  AND auth.role() = 'authenticated'
);

-- 5. DELETE policy - Allow authenticated users to delete blog images
CREATE POLICY "Allow authenticated users to delete blog images"
ON storage.objects
FOR DELETE
TO authenticated
USING (
  bucket_id = 'blog-images'
  AND auth.role() = 'authenticated'
);

-- Verify the policies were created
SELECT policyname, permissive, roles, cmd, qual 
FROM pg_policies 
WHERE tablename = 'objects' 
AND schemaname = 'storage'
AND policyname LIKE '%blog%';
