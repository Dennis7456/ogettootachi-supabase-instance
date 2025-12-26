-- Check news articles count in Supabase database
SELECT 
  'Total news articles' as description,
  COUNT(*) as count
FROM blog_posts 
WHERE category = 'news';

-- Show all news articles with details
SELECT 
  id,
  title,
  status,
  published,
  created_at,
  author_name,
  hygraph_id,
  category
FROM blog_posts 
WHERE category = 'news'
ORDER BY created_at DESC;

-- Show count by category
SELECT 
  category,
  COUNT(*) as count
FROM blog_posts 
GROUP BY category
ORDER BY count DESC;