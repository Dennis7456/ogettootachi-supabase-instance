-- Check for Kennedy Ogeto blog post in Supabase
-- Run this in your Supabase SQL Editor

-- 1. Search for posts with Kennedy Ogeto in the title
SELECT 
    id,
    title,
    status,
    created_at,
    updated_at,
    category,
    tags,
    CASE 
        WHEN urls IS NOT NULL THEN array_length(urls, 1)
        ELSE 0 
    END as url_count,
    CASE 
        WHEN featured_image_url IS NOT NULL THEN 'Yes'
        ELSE 'No'
    END as has_featured_image,
    meta_title,
    meta_description
FROM blog_posts 
WHERE title ILIKE '%Kennedy Ogeto%'
ORDER BY created_at DESC;

-- 2. Show the URLs if any exist
SELECT 
    id,
    title,
    urls
FROM blog_posts 
WHERE title ILIKE '%Kennedy Ogeto%' 
AND urls IS NOT NULL;

-- 3. Check recent posts (last 24 hours)
SELECT 
    id,
    title,
    status,
    created_at
FROM blog_posts 
WHERE created_at >= NOW() - INTERVAL '24 hours'
ORDER BY created_at DESC;

-- 4. Count total blog posts
SELECT COUNT(*) as total_posts FROM blog_posts;

-- 5. Show latest 5 posts
SELECT 
    id,
    title,
    status,
    created_at
FROM blog_posts 
ORDER BY created_at DESC 
LIMIT 5;