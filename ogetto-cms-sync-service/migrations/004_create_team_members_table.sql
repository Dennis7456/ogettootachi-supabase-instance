-- Migration: Create team_members integration table
-- Description: Creates team members table linking to auth.users with email-based constraints
-- Date: 2023-11-01

-- Enable pg_trgm extension for text search (if not already enabled)
CREATE EXTENSION IF NOT EXISTS pg_trgm;

-- Create team_members table
CREATE TABLE IF NOT EXISTS team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  hygraph_id TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  title TEXT,
  bio TEXT,
  profile_image_url TEXT,
  display_order INTEGER DEFAULT 0,
  featured BOOLEAN DEFAULT false,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  
  -- Constraints
  CONSTRAINT team_members_email_format CHECK (email ~* '^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$'),
  CONSTRAINT team_members_first_name_not_empty CHECK (LENGTH(TRIM(first_name)) > 0),
  CONSTRAINT team_members_last_name_not_empty CHECK (LENGTH(TRIM(last_name)) > 0),
  CONSTRAINT team_members_display_order_positive CHECK (display_order >= 0)
);

-- Add comments for documentation
COMMENT ON TABLE team_members IS 'Team members synchronized from Hygraph CMS and linked to Supabase auth';
COMMENT ON COLUMN team_members.user_id IS 'Reference to auth.users table (nullable for team members without accounts)';
COMMENT ON COLUMN team_members.hygraph_id IS 'Unique identifier from Hygraph CMS';
COMMENT ON COLUMN team_members.email IS 'Email address used for linking between systems';
COMMENT ON COLUMN team_members.first_name IS 'Team member first name';
COMMENT ON COLUMN team_members.last_name IS 'Team member last name';
COMMENT ON COLUMN team_members.title IS 'Professional title/position';
COMMENT ON COLUMN team_members.bio IS 'Professional biography';
COMMENT ON COLUMN team_members.profile_image_url IS 'URL to profile image';
COMMENT ON COLUMN team_members.display_order IS 'Sort order for display (lower = first)';
COMMENT ON COLUMN team_members.featured IS 'Whether to feature prominently on website';
COMMENT ON COLUMN team_members.active IS 'Whether team member is currently active';

-- Create indexes for performance
CREATE INDEX IF NOT EXISTS idx_team_members_hygraph_id 
ON team_members(hygraph_id);

CREATE INDEX IF NOT EXISTS idx_team_members_email 
ON team_members(email);

CREATE INDEX IF NOT EXISTS idx_team_members_user_id 
ON team_members(user_id) WHERE user_id IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_team_members_active 
ON team_members(active) WHERE active = true;

CREATE INDEX IF NOT EXISTS idx_team_members_featured 
ON team_members(featured) WHERE featured = true;

CREATE INDEX IF NOT EXISTS idx_team_members_display_order 
ON team_members(display_order, last_name, first_name);

CREATE INDEX IF NOT EXISTS idx_team_members_name_search 
ON team_members USING gin((first_name || ' ' || last_name) gin_trgm_ops);

-- Create updated_at trigger
CREATE TRIGGER update_team_members_updated_at 
    BEFORE UPDATE ON team_members 
    FOR EACH ROW 
    EXECUTE FUNCTION update_updated_at_column();

-- Create function to maintain email consistency with auth.users
CREATE OR REPLACE FUNCTION sync_team_member_email()
RETURNS TRIGGER AS $$
BEGIN
  -- When user_id is set, ensure email matches auth.users
  IF NEW.user_id IS NOT NULL THEN
    -- Check if email matches the auth user
    IF NOT EXISTS (
      SELECT 1 FROM auth.users 
      WHERE id = NEW.user_id AND email = NEW.email
    ) THEN
      -- Try to find auth user by email and update user_id
      SELECT id INTO NEW.user_id 
      FROM auth.users 
      WHERE email = NEW.email;
      
      -- If no matching auth user found, clear user_id
      IF NEW.user_id IS NULL THEN
        RAISE NOTICE 'No auth.users record found for email %, clearing user_id', NEW.email;
      END IF;
    END IF;
  ELSE
    -- If user_id is NULL, try to find matching auth user by email
    SELECT id INTO NEW.user_id 
    FROM auth.users 
    WHERE email = NEW.email;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create email sync trigger
CREATE TRIGGER sync_team_member_email_trigger
    BEFORE INSERT OR UPDATE ON team_members
    FOR EACH ROW
    EXECUTE FUNCTION sync_team_member_email();

-- Create function to handle auth.users email changes
CREATE OR REPLACE FUNCTION handle_auth_user_email_change()
RETURNS TRIGGER AS $$
BEGIN
  -- Update team_members email when auth.users email changes
  IF OLD.email != NEW.email THEN
    UPDATE team_members 
    SET email = NEW.email, updated_at = NOW()
    WHERE user_id = NEW.id;
  END IF;
  
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

-- Create trigger on auth.users for email changes
-- Note: This trigger will be created if auth.users table exists and we have permissions
DO $$
BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'auth' AND table_name = 'users') THEN
    CREATE TRIGGER handle_auth_user_email_change_trigger
        AFTER UPDATE OF email ON auth.users
        FOR EACH ROW
        EXECUTE FUNCTION handle_auth_user_email_change();
  END IF;
EXCEPTION
  WHEN insufficient_privilege THEN
    RAISE NOTICE 'Insufficient privileges to create trigger on auth.users - will need to be created manually';
  WHEN OTHERS THEN
    RAISE NOTICE 'Could not create trigger on auth.users: %', SQLERRM;
END $$;

-- Create team_member_practice_areas junction table for many-to-many relationship
CREATE TABLE IF NOT EXISTS team_member_practice_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  team_member_id UUID NOT NULL REFERENCES team_members(id) ON DELETE CASCADE,
  practice_area_id UUID NOT NULL REFERENCES practice_areas(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  
  UNIQUE(team_member_id, practice_area_id)
);

-- Add comments for junction table
COMMENT ON TABLE team_member_practice_areas IS 'Many-to-many relationship between team members and practice areas';
COMMENT ON COLUMN team_member_practice_areas.team_member_id IS 'Reference to team member';
COMMENT ON COLUMN team_member_practice_areas.practice_area_id IS 'Reference to practice area';

-- Create indexes for junction table
CREATE INDEX IF NOT EXISTS idx_team_member_practice_areas_team_member 
ON team_member_practice_areas(team_member_id);

CREATE INDEX IF NOT EXISTS idx_team_member_practice_areas_practice_area 
ON team_member_practice_areas(practice_area_id);

-- Insert sync metadata entry for team members
INSERT INTO sync_metadata (hygraph_id, entity_type, sync_status) 
VALUES ('team_members_entity', 'team_member', 'synced')
ON CONFLICT (hygraph_id, entity_type) DO NOTHING;

-- Rollback instructions (commented):
-- DROP TRIGGER IF EXISTS handle_auth_user_email_change_trigger ON auth.users;
-- DROP TRIGGER IF EXISTS sync_team_member_email_trigger ON team_members;
-- DROP TRIGGER IF EXISTS update_team_members_updated_at ON team_members;
-- DROP FUNCTION IF EXISTS handle_auth_user_email_change();
-- DROP FUNCTION IF EXISTS sync_team_member_email();
-- DROP INDEX IF EXISTS idx_team_member_practice_areas_team_member;
-- DROP INDEX IF EXISTS idx_team_member_practice_areas_practice_area;
-- DROP TABLE IF EXISTS team_member_practice_areas;
-- DROP INDEX IF EXISTS idx_team_members_hygraph_id;
-- DROP INDEX IF EXISTS idx_team_members_email;
-- DROP INDEX IF EXISTS idx_team_members_user_id;
-- DROP INDEX IF EXISTS idx_team_members_active;
-- DROP INDEX IF EXISTS idx_team_members_featured;
-- DROP INDEX IF EXISTS idx_team_members_display_order;
-- DROP INDEX IF EXISTS idx_team_members_name_search;
-- DELETE FROM sync_metadata WHERE hygraph_id = 'team_members_entity' AND entity_type = 'team_member';
-- DROP TABLE IF EXISTS team_members;