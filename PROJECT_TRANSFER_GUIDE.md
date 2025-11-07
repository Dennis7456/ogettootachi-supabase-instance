# Complete Supabase Project Transfer Guide
## Migrating Ogeto Otachi Law Firm Application to New Supabase Instance

### 📋 Overview

This guide provides a comprehensive step-by-step process for transferring the complete Ogeto Otachi Law Firm application from one Supabase instance to another. This includes all database schemas, migrations, Edge Functions, storage buckets, policies, and configurations.

**Yes, it is absolutely possible to get a complete snapshot and recreate the entire Supabase instance in a new project.**

---

## 🎯 What Will Be Transferred

### Database Components
- **92 Migration Files** - Complete database schema evolution
- **15+ Database Tables** - All application tables with relationships
- **Row Level Security (RLS) Policies** - All security policies
- **Database Functions** - Custom PostgreSQL functions
- **Triggers** - Automated database triggers
- **Indexes** - Performance optimization indexes
- **Extensions** - PostgreSQL extensions (pgvector, etc.)

### Edge Functions
- **30+ Edge Functions** - All serverless functions
- **Email Templates** - HTML email templates
- **CORS Configuration** - Cross-origin resource sharing setup
- **Function Dependencies** - All TypeScript dependencies

### Storage Infrastructure
- **Storage Buckets** - All file storage buckets
- **Storage Policies** - File access and security policies
- **File Configurations** - Size limits, MIME types, public access

### Configuration
- **Supabase Config** - Project configuration files
- **Environment Variables** - All required environment settings
- **API Keys** - Service role and anon keys setup

---

## 🚀 Pre-Migration Checklist

### Prerequisites
- [ ] New Supabase project created
- [ ] Supabase CLI installed and authenticated
- [ ] Access to both source and destination projects
- [ ] Backup of current project (recommended)
- [ ] 2-4 hours of uninterrupted time
- [ ] Stable internet connection

### Required Tools
```bash
# Install Supabase CLI
npm install -g supabase

# Verify installation
supabase --version

# Login to Supabase
supabase login
```

---

## 📊 Step 1: Complete Project Analysis

### 1.1 Document Current State

Create a comprehensive inventory of your current Supabase instance:

```bash
# Create project inventory
mkdir -p migration-backup
cd migration-backup

# Document current project details
echo "=== SUPABASE PROJECT INVENTORY ===" > project-inventory.txt
echo "Date: $(date)" >> project-inventory.txt
echo "Source Project: [YOUR_SOURCE_PROJECT_REF]" >> project-inventory.txt
echo "Destination Project: [YOUR_DEST_PROJECT_REF]" >> project-inventory.txt
echo "" >> project-inventory.txt
```

### 1.2 Export Current Configuration

```bash
# Export current project configuration
supabase projects list > current-projects.txt

# Get project details
supabase projects api-keys --project-ref [YOUR_SOURCE_PROJECT_REF] > source-api-keys.txt
```

---

## 🗄️ Step 2: Database Schema Migration

### 2.1 Export Complete Database Schema

```bash
# Create database dump
supabase db dump --project-ref [YOUR_SOURCE_PROJECT_REF] --schema public > complete-schema.sql

# Export with data (if needed)
supabase db dump --project-ref [YOUR_SOURCE_PROJECT_REF] --data-only > complete-data.sql

# Export only structure
supabase db dump --project-ref [YOUR_SOURCE_PROJECT_REF] --schema-only > schema-only.sql
```

### 2.2 Migrate All Migration Files

The project contains **92 migration files**. Copy all migrations to the new project:

```bash
# Copy all migration files
cp -r supabase/migrations/* [NEW_PROJECT_PATH]/supabase/migrations/

# Verify migration files
ls -la [NEW_PROJECT_PATH]/supabase/migrations/ | wc -l
# Should show 92 files
```

### 2.3 Key Migration Files to Verify

Ensure these critical migrations are included:

```bash
# Core table creation
20250729192218_create_all_tables.sql

# Storage setup
20250801182000_setup_storage_buckets.sql

# Job applications storage
20250802000017_setup_job_applications_storage.sql

# Analytics tables
20250729192708_create_analytics_tables.sql

# Blog posts and files
20250801170000_create_blog_posts_table.sql
20250801181000_create_blog_post_files_table.sql

# Job postings and applications
20250802000002_create_job_postings_table.sql
20250802000005_create_job_applications_table.sql
```

---

## ⚡ Step 3: Edge Functions Migration

### 3.1 Copy All Edge Functions

The project contains **30+ Edge Functions**. Copy all functions:

```bash
# Copy all Edge Functions
cp -r supabase/functions/* [NEW_PROJECT_PATH]/supabase/functions/

# Verify function count
ls -la [NEW_PROJECT_PATH]/supabase/functions/ | grep "^d" | wc -l
# Should show 30+ directories
```

### 3.2 Critical Edge Functions to Verify

Ensure these essential functions are included:

#### Authentication & User Management
- `handle-invitation/` - Staff invitation system
- `confirm-invitation/` - Invitation confirmation
- `setup-password/` - Password setup for invited users
- `create-admin-profile/` - Admin profile creation

#### Email & Communication
- `send-email/` - Generic email sending
- `send-event-notification/` - Event notifications
- `send-application-email/` - Job application emails
- `send-password-change-email/` - Password reset emails

#### Job Management
- `get-job-postings/` - Retrieve job postings
- `create-job-posting/` - Create new job postings
- `update-job-posting/` - Update existing jobs
- `delete-job-posting/` - Delete job postings
- `publish-job-posting/` - Publish jobs
- `unpublish-job-posting/` - Unpublish jobs

#### Application Management
- `submit-application/` - Submit job applications
- `get-applications/` - Retrieve applications
- `update-application-status/` - Update application status
- `delete-application/` - Delete applications
- `upload-application-file/` - File upload for applications
- `delete-application-file/` - Delete application files

#### Analytics & Tracking
- `track-job-view/` - Track job posting views
- `track-application-event/` - Track application events
- `get-job-analytics/` - Retrieve job analytics

#### Utility Functions
- `test-simple/` - Health check function
- `deploy-rpc/` - RPC function deployment
- `sync-user-emails/` - User email synchronization
- `delete-user/` - User deletion
- `check-email-confirmation/` - Email confirmation check

### 3.3 Copy Email Templates

```bash
# Copy email templates
cp -r supabase/functions/email-templates/* [NEW_PROJECT_PATH]/supabase/functions/email-templates/

# Verify templates
ls -la [NEW_PROJECT_PATH]/supabase/functions/email-templates/
```

Email templates include:
- `admin-application-notification.html`
- `application-received.html`
- `password-reset-confirmation.html`
- `password-reset.html`
- `staff-invitation.html`

---

## 🗂️ Step 4: Storage Infrastructure Migration

### 4.1 Create Storage Buckets

The project uses multiple storage buckets. Create them in the new instance:

```sql
-- Run in new Supabase SQL Editor

-- 1. Blog Images Bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'blog-images', 
    'blog-images', 
    true, 
    5242880, 
    ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']
) ON CONFLICT (id) DO NOTHING;

-- 2. Blog Documents Bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'blog-documents', 
    'blog-documents', 
    true, 
    10485760, 
    ARRAY[
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'application/vnd.ms-excel',
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        'application/vnd.ms-powerpoint',
        'application/vnd.openxmlformats-officedocument.presentationml.presentation'
    ]
) ON CONFLICT (id) DO NOTHING;

-- 3. User Profiles Bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'user-profiles', 
    'user-profiles', 
    true, 
    5242880, 
    ARRAY['image/jpeg', 'image/png', 'image/gif', 'image/webp']
) ON CONFLICT (id) DO NOTHING;

-- 4. Legal Resources Documents Bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'legal-resources-documents', 
    'legal-resources-documents', 
    true, 
    10485760, 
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
) ON CONFLICT (id) DO NOTHING;

-- 5. Job Applications Bucket
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'job-applications', 
    'job-applications', 
    true, 
    10485760, 
    ARRAY[
        'application/pdf',
        'application/msword',
        'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
        'text/plain'
    ]
) ON CONFLICT (id) DO NOTHING;
```

### 4.2 Create Storage Policies

```sql
-- Storage Policies for blog-images bucket
CREATE POLICY "Allow authenticated users to upload blog images" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'blog-images' AND
  auth.role() = 'authenticated'
);

CREATE POLICY "Allow public read access to blog images" ON storage.objects
FOR SELECT USING (bucket_id = 'blog-images');

CREATE POLICY "Allow authenticated users to update blog images" ON storage.objects
FOR UPDATE USING (
  bucket_id = 'blog-images' AND
  auth.role() = 'authenticated'
);

CREATE POLICY "Allow authenticated users to delete blog images" ON storage.objects
FOR DELETE USING (
  bucket_id = 'blog-images' AND
  auth.role() = 'authenticated'
);

-- Storage Policies for blog-documents bucket
CREATE POLICY "Allow authenticated users to upload blog documents" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'blog-documents' AND
  auth.role() = 'authenticated'
);

CREATE POLICY "Allow public read access to blog documents" ON storage.objects
FOR SELECT USING (bucket_id = 'blog-documents');

CREATE POLICY "Allow authenticated users to update blog documents" ON storage.objects
FOR UPDATE USING (
  bucket_id = 'blog-documents' AND
  auth.role() = 'authenticated'
);

CREATE POLICY "Allow authenticated users to delete blog documents" ON storage.objects
FOR DELETE USING (
  bucket_id = 'blog-documents' AND
  auth.role() = 'authenticated'
);

-- Storage Policies for user-profiles bucket
CREATE POLICY "Allow authenticated users to upload profile pictures" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'user-profiles' AND
  auth.role() = 'authenticated'
);

CREATE POLICY "Allow public read access to profile pictures" ON storage.objects
FOR SELECT USING (bucket_id = 'user-profiles');

CREATE POLICY "Allow users to update their own profile pictures" ON storage.objects
FOR UPDATE USING (
  bucket_id = 'user-profiles' AND
  auth.role() = 'authenticated'
);

-- Storage Policies for legal-resources-documents bucket
CREATE POLICY "Allow authenticated users to upload legal resources" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'legal-resources-documents' AND
  auth.role() = 'authenticated'
);

CREATE POLICY "Allow public read access to legal resources" ON storage.objects
FOR SELECT USING (bucket_id = 'legal-resources-documents');

CREATE POLICY "Allow authenticated users to update legal resources" ON storage.objects
FOR UPDATE USING (
  bucket_id = 'legal-resources-documents' AND
  auth.role() = 'authenticated'
);

CREATE POLICY "Allow authenticated users to delete legal resources" ON storage.objects
FOR DELETE USING (
  bucket_id = 'legal-resources-documents' AND
  auth.role() = 'authenticated'
);

-- Storage Policies for job-applications bucket
CREATE POLICY "Allow authenticated users to upload job application files" ON storage.objects
FOR INSERT WITH CHECK (
  bucket_id = 'job-applications' AND
  auth.role() = 'authenticated'
);

CREATE POLICY "Allow authenticated users to read job application files" ON storage.objects
FOR SELECT USING (
  bucket_id = 'job-applications' AND
  auth.role() = 'authenticated'
);

CREATE POLICY "Allow authenticated users to update job application files" ON storage.objects
FOR UPDATE USING (
  bucket_id = 'job-applications' AND
  auth.role() = 'authenticated'
);

CREATE POLICY "Allow authenticated users to delete job application files" ON storage.objects
FOR DELETE USING (
  bucket_id = 'job-applications' AND
  auth.role() = 'authenticated'
);
```

---

## 🔧 Step 5: Configuration Migration

### 5.1 Copy Supabase Configuration

```bash
# Copy config.toml
cp supabase/config.toml [NEW_PROJECT_PATH]/supabase/config.toml

# Update project reference in config.toml
sed -i 's/project_id = ".*"/project_id = "[NEW_PROJECT_REF]"/' [NEW_PROJECT_PATH]/supabase/config.toml
```

### 5.2 Update Environment Variables

Create new environment files for the new project:

```bash
# Create new environment file
cat > [NEW_PROJECT_PATH]/.env.local << EOF
# New Supabase Project Configuration
VITE_SUPABASE_URL=https://[NEW_PROJECT_REF].supabase.co
VITE_SUPABASE_ANON_KEY=[NEW_ANON_KEY]
VITE_SUPABASE_SERVICE_ROLE_KEY=[NEW_SERVICE_ROLE_KEY]

# App Configuration
VITE_APP_NAME="Ogeto, Otachi & Co. Advocates"
VITE_DEBUG=true
EOF
```

---

## 🚀 Step 6: Deployment Process

### 6.1 Link New Project

```bash
# Navigate to new project directory
cd [NEW_PROJECT_PATH]

# Link to new Supabase project
supabase link --project-ref [NEW_PROJECT_REF]

# Verify link
supabase status
```

### 6.2 Deploy Database Schema

```bash
# Reset database to apply all migrations
supabase db reset

# Verify all tables were created
supabase db diff --schema public
```

### 6.3 Deploy Edge Functions

```bash
# Deploy all Edge Functions
supabase functions deploy

# Verify functions are deployed
supabase functions list
```

### 6.4 Deploy Storage Configuration

```bash
# Deploy storage buckets and policies
supabase storage deploy

# Verify storage buckets
supabase storage ls
```

---

## ✅ Step 7: Verification & Testing

### 7.1 Database Verification

```sql
-- Verify all tables exist
SELECT table_name 
FROM information_schema.tables 
WHERE table_schema = 'public' 
ORDER BY table_name;

-- Expected tables:
-- analytics_pageviews
-- analytics_time_on_page
-- appointments
-- blog_post_files
-- blog_posts
-- contact_messages
-- documents
-- email_logs
-- job_analytics
-- job_applications
-- job_postings
-- message_replies
-- notifications
-- practice_areas
-- profiles
-- team_members
-- time_slots
-- user_invitations
```

### 7.2 Edge Functions Verification

```bash
# Test each critical function
curl -X POST "https://[NEW_PROJECT_REF].supabase.co/functions/v1/test-simple" \
  -H "Authorization: Bearer [ANON_KEY]" \
  -H "Content-Type: application/json"

# Expected response: {"message": "Hello from Supabase Edge Function!"}
```

### 7.3 Storage Verification

```bash
# List all storage buckets
supabase storage ls

# Expected buckets:
# blog-documents
# blog-images
# job-applications
# legal-resources-documents
# user-profiles
```

### 7.4 Frontend Configuration Update

Update the frontend to point to the new Supabase instance:

```bash
# Update frontend environment
cd ogeto-otachi-frontend

# Update .env.local
cat > .env.local << EOF
VITE_SUPABASE_URL=https://[NEW_PROJECT_REF].supabase.co
VITE_SUPABASE_ANON_KEY=[NEW_ANON_KEY]
VITE_APP_NAME="Ogeto, Otachi & Co. Advocates"
VITE_DEBUG=true
EOF

# Test frontend connection
npm run dev
```

---

## 🔄 Step 8: Data Migration (Optional)

### 8.1 Export Data from Source

```bash
# Export all data
supabase db dump --project-ref [SOURCE_PROJECT_REF] --data-only > all-data.sql

# Export specific tables
supabase db dump --project-ref [SOURCE_PROJECT_REF] --table profiles --data-only > profiles-data.sql
supabase db dump --project-ref [SOURCE_PROJECT_REF] --table blog_posts --data-only > blog-posts-data.sql
supabase db dump --project-ref [SOURCE_PROJECT_REF] --table job_postings --data-only > job-postings-data.sql
```

### 8.2 Import Data to Destination

```bash
# Import all data
psql "postgresql://postgres:[PASSWORD]@db.[NEW_PROJECT_REF].supabase.co:5432/postgres" -f all-data.sql

# Or import specific tables
psql "postgresql://postgres:[PASSWORD]@db.[NEW_PROJECT_REF].supabase.co:5432/postgres" -f profiles-data.sql
psql "postgresql://postgres:[PASSWORD]@db.[NEW_PROJECT_REF].supabase.co:5432/postgres" -f blog-posts-data.sql
psql "postgresql://postgres:[PASSWORD]@db.[NEW_PROJECT_REF].supabase.co:5432/postgres" -f job-postings-data.sql
```

### 8.3 File Storage Migration

```bash
# Download files from source buckets
supabase storage download --project-ref [SOURCE_PROJECT_REF] --bucket blog-images ./backup/blog-images/
supabase storage download --project-ref [SOURCE_PROJECT_REF] --bucket blog-documents ./backup/blog-documents/
supabase storage download --project-ref [SOURCE_PROJECT_REF] --bucket user-profiles ./backup/user-profiles/

# Upload files to destination buckets
supabase storage upload --project-ref [NEW_PROJECT_REF] --bucket blog-images ./backup/blog-images/*
supabase storage upload --project-ref [NEW_PROJECT_REF] --bucket blog-documents ./backup/blog-documents/*
supabase storage upload --project-ref [NEW_PROJECT_REF] --bucket user-profiles ./backup/user-profiles/*
```

---

## 🛡️ Step 9: Security & Access Configuration

### 9.1 Configure API Keys

```bash
# Get new API keys
supabase projects api-keys --project-ref [NEW_PROJECT_REF]

# Update service role key in Edge Functions
# Update all Edge Functions that use service role key
```

### 9.2 Configure Authentication

```sql
-- Verify auth configuration
SELECT * FROM auth.users LIMIT 5;

-- Check RLS policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd 
FROM pg_policies 
WHERE schemaname = 'public'
ORDER BY tablename, policyname;
```

### 9.3 Test User Access

```bash
# Test admin user creation
curl -X POST "https://[NEW_PROJECT_REF].supabase.co/functions/v1/create-admin-profile" \
  -H "Authorization: Bearer [SERVICE_ROLE_KEY]" \
  -H "Content-Type: application/json" \
  -d '{"user_id": "test-user-id", "profile_data": {"full_name": "Test Admin"}}'
```

---

## 📋 Step 10: Final Checklist

### 10.1 Complete System Verification

- [ ] All 92 migration files applied successfully
- [ ] All 30+ Edge Functions deployed and working
- [ ] All 5 storage buckets created with proper policies
- [ ] All database tables created with RLS policies
- [ ] Frontend connecting to new Supabase instance
- [ ] Authentication system working
- [ ] File upload/download working
- [ ] Email notifications working
- [ ] Job posting system working
- [ ] Blog management working
- [ ] User management working

### 10.2 Performance Testing

```bash
# Test API response times
curl -w "@curl-format.txt" -o /dev/null -s "https://[NEW_PROJECT_REF].supabase.co/rest/v1/profiles"

# Test Edge Function performance
curl -w "@curl-format.txt" -o /dev/null -s "https://[NEW_PROJECT_REF].supabase.co/functions/v1/test-simple"
```

### 10.3 Backup Verification

```bash
# Create backup of new instance
supabase db dump --project-ref [NEW_PROJECT_REF] > new-instance-backup.sql

# Verify backup size
ls -lh new-instance-backup.sql
```

---

## 🚨 Troubleshooting Guide

### Common Issues & Solutions

#### Issue 1: Migration Failures
```bash
# Check migration status
supabase migration list

# Reset and retry
supabase db reset

# Check for conflicts
supabase db diff
```

#### Issue 2: Edge Function Deployment Failures
```bash
# Check function logs
supabase functions logs [FUNCTION_NAME]

# Redeploy specific function
supabase functions deploy [FUNCTION_NAME]

# Check function configuration
cat supabase/functions/[FUNCTION_NAME]/index.ts
```

#### Issue 3: Storage Policy Issues
```sql
-- Check storage policies
SELECT policyname, permissive, roles, cmd, qual 
FROM pg_policies 
WHERE schemaname = 'storage';

-- Recreate problematic policies
DROP POLICY IF EXISTS "policy_name" ON storage.objects;
CREATE POLICY "policy_name" ON storage.objects ...;
```

#### Issue 4: RLS Policy Conflicts
```sql
-- Check RLS policies
SELECT schemaname, tablename, policyname, permissive, roles, cmd 
FROM pg_policies 
WHERE schemaname = 'public';

-- Disable RLS temporarily for testing
ALTER TABLE [table_name] DISABLE ROW LEVEL SECURITY;
-- Test operations
ALTER TABLE [table_name] ENABLE ROW LEVEL SECURITY;
```

#### Issue 5: Authentication Issues
```bash
# Check auth configuration
supabase projects api-keys --project-ref [NEW_PROJECT_REF]

# Verify JWT configuration
curl -H "Authorization: Bearer [ANON_KEY]" \
  "https://[NEW_PROJECT_REF].supabase.co/rest/v1/profiles"
```

---

## 📊 Migration Timeline

### Estimated Time Requirements

| Phase | Duration | Description |
|-------|----------|-------------|
| **Preparation** | 30 minutes | Project setup, tool verification |
| **Database Migration** | 45 minutes | Schema export/import, migrations |
| **Edge Functions** | 60 minutes | Function deployment, testing |
| **Storage Setup** | 30 minutes | Buckets, policies, verification |
| **Configuration** | 20 minutes | Environment setup, linking |
| **Testing** | 45 minutes | Verification, troubleshooting |
| **Data Migration** | 30 minutes | Data export/import (optional) |
| **Final Testing** | 30 minutes | End-to-end testing |
| **Total** | **4-5 hours** | Complete migration |

### Critical Path Items

1. **Database Schema** - Must be completed first
2. **Edge Functions** - Required for application functionality
3. **Storage Buckets** - Required for file operations
4. **Frontend Configuration** - Required for application access

---

## 🎯 Success Criteria

### Migration Success Indicators

- [ ] All database tables created successfully
- [ ] All Edge Functions responding correctly
- [ ] All storage buckets accessible
- [ ] Frontend application loading without errors
- [ ] User authentication working
- [ ] File upload/download working
- [ ] Email notifications sending
- [ ] All CRUD operations functional
- [ ] Performance comparable to source instance

### Post-Migration Tasks

1. **Update DNS/URLs** - Point production URLs to new instance
2. **Update Documentation** - Update all references to new project
3. **Monitor Performance** - Watch for any performance issues
4. **User Communication** - Notify users of any changes
5. **Backup Strategy** - Implement regular backups for new instance

---

## 📞 Support & Resources

### Documentation References
- [Supabase CLI Documentation](https://supabase.com/docs/guides/cli)
- [Supabase Migration Guide](https://supabase.com/docs/guides/database/migrations)
- [Supabase Edge Functions Guide](https://supabase.com/docs/guides/functions)
- [Supabase Storage Guide](https://supabase.com/docs/guides/storage)

### Emergency Contacts
- Supabase Support: [support@supabase.com](mailto:support@supabase.com)
- Supabase Discord: [discord.supabase.com](https://discord.supabase.com)
- Supabase GitHub: [github.com/supabase/supabase](https://github.com/supabase/supabase)

---

**Migration Guide Version**: 1.0  
**Last Updated**: January 2025  
**Compatibility**: Supabase CLI v1.100+  
**Estimated Migration Time**: 4-5 hours

---

*This guide provides a complete migration path for the Ogeto Otachi Law Firm application. Follow each step carefully and verify each phase before proceeding to the next. Keep backups of both source and destination instances throughout the process.*


