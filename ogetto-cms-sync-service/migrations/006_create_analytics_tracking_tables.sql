-- Migration: Create analytics and tracking tables
-- Description: Creates insights_analytics and resource_downloads tables with performance indexes
-- Date: 2023-11-01

-- Create insights_analytics table
CREATE TABLE IF NOT EXISTS insights_analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  insight_hygraph_id TEXT NOT NULL,
  view_count INTEGER DEFAULT 0,
  unique_views INTEGER DEFAULT 0,
  last_viewed_at TIMESTAMPTZ,
  average_read_time_seconds INTEGER,
  bounce_rate DECIMAL(5,2),
  shares_count INTEGER DEFAULT 0,
  comments_count INTEGER DEFAULT 0,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Constraints
  CONSTRAINT insights_analytics_view_count_positive CHECK (view_count >= 0),
  CONSTRAINT insights_analytics_unique_views_positive CHECK (unique_views >= 0),
  CONSTRAINT insights_analytics_unique_views_lte_total CHECK (unique_views <= view_count),
  CONSTRAINT insights_analytics_read_time_positive CHECK (average_read_time_seconds IS NULL OR average_read_time_seconds > 0),
  CONSTRAINT insights_analytics_bounce_rate_valid CHECK (bounce_rate IS NULL OR (bounce_rate >= 0 AND bounce_rate <= 100)),
  CONSTRAINT insights_analytics_shares_positive CHECK (shares_count >= 0),
  CONSTRAINT insights_analytics_comments_positive CHECK (comments_count >= 0),
  
  UNIQUE(insight_hygraph_id)
);

-- Add comments for insights_analytics
COMMENT ON TABLE insights_analytics IS 'Analytics data for insights/articles from Hygraph CMS';
COMMENT ON COLUMN insights_analytics.insight_hygraph_id IS 'Reference to insight in Hygraph CMS';
COMMENT ON COLUMN insights_analytics.view_count IS 'Total number of views';
COMMENT ON COLUMN insights_analytics.unique_views IS 'Number of unique visitors';
COMMENT ON COLUMN insights_analytics.last_viewed_at IS 'Timestamp of most recent view';
COMMENT ON COLUMN insights_analytics.average_read_time_seconds IS 'Average time spent reading (seconds)';
COMMENT ON COLUMN insights_analytics.bounce_rate IS 'Percentage of single-page sessions';
COMMENT ON COLUMN insights_analytics.shares_count IS 'Number of times shared on social media';
COMMENT ON COLUMN insights_analytics.comments_count IS 'Number of comments received';

-- Create resource_downloads table
CREATE TABLE IF NOT EXISTS resource_downloads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_hygraph_id TEXT NOT NULL,
  user_email TEXT,
  user_ip INET,
  user_agent TEXT,
  referrer_url TEXT,
  download_count INTEGER DEFAULT 1,
  file_size_bytes BIGINT,
  download_duration_ms INTEGER,
  downloaded_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Constraints
  CONSTRAINT resource_downloads_download_count_positive CHECK (download_count > 0),
  CONSTRAINT resource_downloads_file_size_positive CHECK (file_size_bytes IS NULL OR file_size_bytes > 0),
  CONSTRAINT resource_downloads_duration_positive CHECK (download_duration_ms IS NULL OR download_duration_ms > 0),
  CONSTRAINT resource_downloads_email_format CHECK (user_email IS NULL OR user_email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$')
);

-- Add comments for resource_downloads
COMMENT ON TABLE resource_downloads IS 'Tracking table for resource downloads from Hygraph CMS';
COMMENT ON COLUMN resource_downloads.resource_hygraph_id IS 'Reference to resource in Hygraph CMS';
COMMENT ON COLUMN resource_downloads.user_email IS 'Email of user who downloaded (if provided)';
COMMENT ON COLUMN resource_downloads.user_ip IS 'IP address of downloader';
COMMENT ON COLUMN resource_downloads.user_agent IS 'Browser user agent string';
COMMENT ON COLUMN resource_downloads.referrer_url IS 'URL that referred to the download';
COMMENT ON COLUMN resource_downloads.download_count IS 'Number of downloads in this session';
COMMENT ON COLUMN resource_downloads.file_size_bytes IS 'Size of downloaded file in bytes';
COMMENT ON COLUMN resource_downloads.download_duration_ms IS 'Time taken to download in milliseconds';
COMMENT ON COLUMN resource_downloads.downloaded_at IS 'Timestamp of download';

-- Create insight_views table for detailed view tracking
CREATE TABLE IF NOT EXISTS insight_views (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  insight_hygraph_id TEXT NOT NULL,
  user_ip INET,
  user_agent TEXT,
  referrer_url TEXT,
  session_id TEXT,
  read_time_seconds INTEGER,
  scroll_percentage INTEGER,
  viewed_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Constraints
  CONSTRAINT insight_views_read_time_positive CHECK (read_time_seconds IS NULL OR read_time_seconds > 0),
  CONSTRAINT insight_views_scroll_percentage_valid CHECK (scroll_percentage IS NULL OR (scroll_percentage >= 0 AND scroll_percentage <= 100))
);

-- Add comments for insight_views
COMMENT ON TABLE insight_views IS 'Detailed view tracking for individual insight page visits';
COMMENT ON COLUMN insight_views.insight_hygraph_id IS 'Reference to insight in Hygraph CMS';
COMMENT ON COLUMN insight_views.user_ip IS 'IP address of viewer';
COMMENT ON COLUMN insight_views.user_agent IS 'Browser user agent string';
COMMENT ON COLUMN insight_views.referrer_url IS 'URL that referred to the insight';
COMMENT ON COLUMN insight_views.session_id IS 'Session identifier for grouping views';
COMMENT ON COLUMN insight_views.read_time_seconds IS 'Time spent reading the insight';
COMMENT ON COLUMN insight_views.scroll_percentage IS 'How far down the page the user scrolled';

-- Create resource_analytics table for aggregated resource statistics
CREATE TABLE IF NOT EXISTS resource_analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_hygraph_id TEXT NOT NULL,
  total_downloads INTEGER DEFAULT 0,
  unique_downloaders INTEGER DEFAULT 0,
  last_downloaded_at TIMESTAMPTZ,
  average_download_time_ms INTEGER,
  most_common_referrer TEXT,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Constraints
  CONSTRAINT resource_analytics_downloads_positive CHECK (total_downloads >= 0),
  CONSTRAINT resource_analytics_unique_positive CHECK (unique_downloaders >= 0),
  CONSTRAINT resource_analytics_unique_lte_total CHECK (unique_downloaders <= total_downloads),
  CONSTRAINT resource_analytics_avg_time_positive CHECK (average_download_time_ms IS NULL OR average_download_time_ms > 0),
  
  UNIQUE(resource_hygraph_id)
);

-- Add comments for resource_analytics
COMMENT ON TABLE resource_analytics IS 'Aggregated analytics for resources from Hygraph CMS';
COMMENT ON COLUMN resource_analytics.resource_hygraph_id IS 'Reference to resource in Hygraph CMS';
COMMENT ON COLUMN resource_analytics.total_downloads IS 'Total number of downloads';
COMMENT ON COLUMN resource_analytics.unique_downloaders IS 'Number of unique downloaders';
COMMENT ON COLUMN resource_analytics.last_downloaded_at IS 'Timestamp of most recent download';
COMMENT ON COLUMN resource_analytics.average_download_time_ms IS 'Average download time in milliseconds';
COMMENT ON COLUMN resource_analytics.most_common_referrer IS 'Most frequent referrer URL';

-- Create indexes for insights_analytics
CREATE INDEX IF NOT EXISTS idx_insights_analytics_hygraph_id 
ON insights_analytics(insight_hygraph_id);

CREATE INDEX IF NOT EXISTS idx_insights_analytics_view_count 
ON insights_analytics(view_count DESC);

CREATE INDEX IF NOT EXISTS idx_insights_analytics_last_viewed 
ON insights_analytics(last_viewed_at DESC);

CREATE INDEX IF NOT EXISTS idx_insights_analytics_unique_views 
ON insights_analytics(unique_views DESC);

-- Create indexes for resource_downloads
CREATE INDEX IF NOT EXISTS idx_resource_downloads_hygraph_id 
ON resource_downloads(resource_hygraph_id);

CREATE INDEX IF NOT EXISTS idx_resource_downloads_downloaded_at 
ON resource_downloads(downloaded_at DESC);

CREATE INDEX IF NOT EXISTS idx_resource_downloads_user_email 
ON resource_downloads(user_email) WHERE user_email IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_resource_downloads_user_ip 
ON resource_downloads(user_ip);

CREATE INDEX IF NOT EXISTS idx_resource_downloads_hygraph_date 
ON resource_downloads(resource_hygraph_id, downloaded_at DESC);

-- Create indexes for insight_views
CREATE INDEX IF NOT EXISTS idx_insight_views_hygraph_id 
ON insight_views(insight_hygraph_id);

CREATE INDEX IF NOT EXISTS idx_insight_views_viewed_at 
ON insight_views(viewed_at DESC);

CREATE INDEX IF NOT EXISTS idx_insight_views_session_id 
ON insight_views(session_id) WHERE session_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_insight_views_hygraph_date 
ON insight_views(insight_hygraph_id, viewed_at DESC);

-- Create indexes for resource_analytics
CREATE INDEX IF NOT EXISTS idx_resource_analytics_hygraph_id 
ON resource_analytics(resource_hygraph_id);

CREATE INDEX IF NOT EXISTS idx_resource_analytics_total_downloads 
ON resource_analytics(total_downloads DESC);

CREATE INDEX IF NOT EXISTS idx_resource_analytics_last_downloaded 
ON resource_analytics(last_downloaded_at DESC);

-- Create updated_at triggers
CREATE TRIGGER update_insights_analytics_updated_at 
    BEFORE UPDATE ON insights_analytics 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER update_resource_analytics_updated_at 
    BEFORE UPDATE ON resource_analytics 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Create function to update insights_analytics from insight_views
CREATE OR REPLACE FUNCTION update_insights_analytics_from_views()
RETURNS TRIGGER AS $$
BEGIN
  -- Update or insert analytics record
  INSERT INTO insights_analytics (
    insight_hygraph_id,
    view_count,
    unique_views,
    last_viewed_at,
    average_read_time_seconds
  )
  VALUES (
    NEW.insight_hygraph_id,
    1,
    1,
    NEW.viewed_at,
    NEW.read_time_seconds
  )
  ON CONFLICT (insight_hygraph_id) DO UPDATE SET
    view_count = insights_analytics.view_count + 1,
    unique_views = (
      SELECT COUNT(DISTINCT user_ip) 
      FROM insight_views 
      WHERE insight_hygraph_id = NEW.insight_hygraph_id
    ),
    last_viewed_at = GREATEST(insights_analytics.last_viewed_at, NEW.viewed_at),
    average_read_time_seconds = (
      SELECT AVG(read_time_seconds)::INTEGER 
      FROM insight_views 
      WHERE insight_hygraph_id = NEW.insight_hygraph_id 
      AND read_time_seconds IS NOT NULL
    ),
    updated_at = NOW();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to update analytics from views
CREATE TRIGGER update_insights_analytics_from_views_trigger
    AFTER INSERT ON insight_views
    FOR EACH ROW
    EXECUTE FUNCTION update_insights_analytics_from_views();

-- Create function to update resource_analytics from resource_downloads
CREATE OR REPLACE FUNCTION update_resource_analytics_from_downloads()
RETURNS TRIGGER AS $$
BEGIN
  -- Update or insert analytics record
  INSERT INTO resource_analytics (
    resource_hygraph_id,
    total_downloads,
    unique_downloaders,
    last_downloaded_at,
    average_download_time_ms
  )
  VALUES (
    NEW.resource_hygraph_id,
    NEW.download_count,
    1,
    NEW.downloaded_at,
    NEW.download_duration_ms
  )
  ON CONFLICT (resource_hygraph_id) DO UPDATE SET
    total_downloads = resource_analytics.total_downloads + NEW.download_count,
    unique_downloaders = (
      SELECT COUNT(DISTINCT COALESCE(user_email, user_ip::TEXT)) 
      FROM resource_downloads 
      WHERE resource_hygraph_id = NEW.resource_hygraph_id
    ),
    last_downloaded_at = GREATEST(resource_analytics.last_downloaded_at, NEW.downloaded_at),
    average_download_time_ms = (
      SELECT AVG(download_duration_ms)::INTEGER 
      FROM resource_downloads 
      WHERE resource_hygraph_id = NEW.resource_hygraph_id 
      AND download_duration_ms IS NOT NULL
    ),
    most_common_referrer = (
      SELECT referrer_url 
      FROM resource_downloads 
      WHERE resource_hygraph_id = NEW.resource_hygraph_id 
      AND referrer_url IS NOT NULL
      GROUP BY referrer_url 
      ORDER BY COUNT(*) DESC 
      LIMIT 1
    ),
    updated_at = NOW();
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger to update analytics from downloads
CREATE TRIGGER update_resource_analytics_from_downloads_trigger
    AFTER INSERT ON resource_downloads
    FOR EACH ROW
    EXECUTE FUNCTION update_resource_analytics_from_downloads();

-- Insert sync metadata entries for analytics tables
INSERT INTO sync_metadata (hygraph_id, entity_type, sync_status) 
VALUES 
  ('insights_analytics_entity', 'insight', 'synced'),
  ('resource_analytics_entity', 'resource', 'synced')
ON CONFLICT (hygraph_id, entity_type) DO NOTHING;

-- Rollback instructions (commented):
-- DROP TRIGGER IF EXISTS update_resource_analytics_from_downloads_trigger ON resource_downloads;
-- DROP TRIGGER IF EXISTS update_insights_analytics_from_views_trigger ON insight_views;
-- DROP TRIGGER IF EXISTS update_resource_analytics_updated_at ON resource_analytics;
-- DROP TRIGGER IF EXISTS update_insights_analytics_updated_at ON insights_analytics;
-- DROP FUNCTION IF EXISTS update_resource_analytics_from_downloads();
-- DROP FUNCTION IF EXISTS update_insights_analytics_from_views();
-- [Drop all indexes...]
-- DELETE FROM sync_metadata WHERE hygraph_id IN ('insights_analytics_entity', 'resource_analytics_entity');
-- DROP TABLE IF EXISTS resource_analytics;
-- DROP TABLE IF EXISTS insight_views;
-- DROP TABLE IF EXISTS resource_downloads;
-- DROP TABLE IF EXISTS insights_analytics;