# Job Posting Synchronization

## Overview

The job posting synchronization feature enables bidirectional synchronization between Hygraph CMS (content authority) and Supabase (application tracking authority) for job postings and applications.

## Architecture

### Data Flow

```
Hygraph CMS (Job Postings)
    ↓ Webhook
Content Sync Service
    ↓ Sync
Supabase (Job Tracking + Applications)
```

### Authority Model

- **Hygraph**: Authoritative for job posting content (title, description, requirements, status)
- **Supabase**: Authoritative for application tracking and statistics

## Features

### 1. Job Posting Synchronization

When a job posting is created or updated in Hygraph:

1. **Validation**: Practice area references are validated
2. **Tracking Record**: A tracking record is created/updated in Supabase `job_postings` table
3. **Reference Mapping**: Hygraph ID is stored for linking applications
4. **Metadata Sync**: Title, location, employment type, and status are synced

### 2. Status Change Propagation

When a job posting status changes in Hygraph:

- **ACTIVE → PAUSED**: Applications remain active, logged for monitoring
- **ACTIVE → CLOSED**: Pending applications are updated to `position_closed` status
- **PAUSED → ACTIVE**: Reactivation is logged, existing applications remain

### 3. Application Tracking

Job applications are linked to job postings using the Hygraph ID reference key:

```typescript
{
  job_posting_hygraph_id: "hygraph_job_id",
  applicant_name: "John Doe",
  applicant_email: "john@example.com",
  status: "submitted"
}
```

### 4. Application Statistics

The `job_postings` table automatically tracks:

- `application_count`: Total number of applications
- `last_application_at`: Timestamp of most recent application

These are updated via database triggers when applications are created or updated.

## Database Schema

### job_postings Table

```sql
CREATE TABLE job_postings (
  id UUID PRIMARY KEY,
  hygraph_id TEXT UNIQUE NOT NULL,
  title TEXT NOT NULL,
  location TEXT NOT NULL,
  employment_type TEXT NOT NULL,
  status TEXT NOT NULL,
  practice_area_id UUID REFERENCES practice_areas(id),
  application_count INTEGER DEFAULT 0,
  last_application_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

### job_applications Table

```sql
CREATE TABLE job_applications (
  id UUID PRIMARY KEY,
  job_posting_hygraph_id TEXT NOT NULL,
  applicant_name TEXT NOT NULL,
  applicant_email TEXT NOT NULL,
  applicant_phone TEXT,
  resume_url TEXT,
  cover_letter TEXT,
  status TEXT DEFAULT 'submitted',
  reviewed_by UUID REFERENCES team_members(id),
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

## API Methods

### SyncService Methods

#### `syncJobPosting(hygraphId: string): Promise<SyncResult>`

Synchronizes a job posting from Hygraph to Supabase.

**Process:**
1. Fetch job posting from Hygraph
2. Validate practice area reference (if present)
3. Check for existing tracking record
4. Create or update tracking record
5. Handle status changes if applicable
6. Update sync metadata

**Returns:** `SyncResult` with success status and operation details

#### `handleJobPostingStatusChange(jobPostingHygraphId, oldStatus, newStatus): Promise<void>`

Handles job posting status changes and propagates effects to applications.

**Status Change Handling:**
- `CLOSED`: Updates pending applications to `position_closed`
- `PAUSED`: Logs for monitoring
- `ACTIVE` (from PAUSED): Logs reactivation

#### `linkJobApplication(applicationId, jobPostingHygraphId): Promise<void>`

Links a job application to a job posting using the Hygraph reference key.

**Process:**
1. Validate job posting exists in Hygraph
2. Ensure job posting is synced to Supabase
3. Update application with reference key

#### `getJobPostingApplicationStats(jobPostingHygraphId): Promise<Stats>`

Retrieves application statistics for a job posting.

**Returns:**
```typescript
{
  total: number,
  byStatus: Record<string, number>,
  recentApplications: number  // Last 7 days
}
```

### SupabaseClient Methods

#### Job Posting Operations

- `getJobPosting(id: string)`
- `getJobPostingByHygraphId(hygraphId: string)`
- `createJobPosting(data)`
- `updateJobPosting(id, updates)`
- `deleteJobPosting(id)`
- `listJobPostings()`

#### Job Application Operations

- `getJobApplication(id: string)`
- `createJobApplication(data)`
- `updateJobApplication(id, updates)`
- `listJobApplications(jobPostingHygraphId?)`

## Usage Examples

### Syncing a Job Posting

```typescript
import { syncService } from './services/SyncService';

// Sync job posting from Hygraph
const result = await syncService.syncJobPosting('hygraph_job_id_123');

if (result.success) {
  console.log('Job posting synced:', result.supabaseId);
} else {
  console.error('Sync failed:', result.error);
}
```

### Creating a Job Application

```typescript
import { supabaseClient } from './clients/SupabaseClient';

const application = await supabaseClient.createJobApplication({
  job_posting_hygraph_id: 'hygraph_job_id_123',
  applicant_name: 'Jane Smith',
  applicant_email: 'jane@example.com',
  applicant_phone: '+1234567890',
  resume_url: 'https://storage.example.com/resumes/jane-smith.pdf',
  cover_letter: 'I am excited to apply...',
  status: 'submitted'
});
```

### Getting Application Statistics

```typescript
import { syncService } from './services/SyncService';

const stats = await syncService.getJobPostingApplicationStats('hygraph_job_id_123');

console.log(`Total applications: ${stats.total}`);
console.log(`By status:`, stats.byStatus);
console.log(`Recent (7 days): ${stats.recentApplications}`);
```

## Webhook Integration

### Hygraph Webhook

When a job posting is created, updated, or deleted in Hygraph, a webhook is sent to the sync service:

```json
{
  "operation": "update",
  "data": {
    "__typename": "JobPosting",
    "id": "hygraph_job_id_123",
    "title": "Senior Attorney",
    "status": "ACTIVE",
    "location": "New York, NY",
    "employmentType": "FULL_TIME"
  }
}
```

The webhook handler automatically triggers the sync process.

## Error Handling

### Validation Errors

If a job posting references an invalid practice area:

```typescript
{
  success: false,
  error: 'Invalid practice area reference',
  syncStatus: 'ERROR',
  conflictData: {
    type: 'validation_error',
    message: 'Invalid practice area reference',
    practiceAreaId: 'invalid_id'
  }
}
```

### Status Change Conflicts

If a job posting cannot be closed due to active applications, the sync metadata is updated with conflict information for manual resolution.

## Monitoring

### Sync Metadata

All sync operations are tracked in the `sync_metadata` table:

```sql
SELECT 
  hygraph_id,
  supabase_id,
  sync_status,
  last_synced_at,
  conflict_data
FROM sync_metadata
WHERE entity_type = 'job_posting';
```

### Application Statistics

Monitor application trends:

```sql
SELECT 
  jp.title,
  jp.status,
  jp.application_count,
  jp.last_application_at,
  COUNT(ja.id) FILTER (WHERE ja.status = 'submitted') as pending_count
FROM job_postings jp
LEFT JOIN job_applications ja ON ja.job_posting_hygraph_id = jp.hygraph_id
GROUP BY jp.id;
```

## Best Practices

1. **Always validate practice area references** before syncing job postings
2. **Handle status changes gracefully** - log all status transitions
3. **Use reference keys consistently** - always link applications via `job_posting_hygraph_id`
4. **Monitor sync failures** - check `sync_metadata` for ERROR status regularly
5. **Track application statistics** - use built-in counters for performance

## Migration

To set up the job posting synchronization:

```bash
npm run migrate
```

This will run migration `007_create_job_postings_table.sql` which creates:
- `job_postings` table
- Indexes for performance
- Triggers for automatic statistics updates
- Updated `job_applications` status constraint

## Requirements Satisfied

This implementation satisfies the following requirements:

- **4.1**: Job postings created in Hygraph create corresponding tracking records in Supabase
- **4.3**: Job posting updates in Hygraph update the reference key mapping in Supabase
- **4.5**: Job posting status changes update visibility consistently in both systems
- **4.4**: Job applications are linked to job postings using reference key values

## Future Enhancements

- Email notifications for status changes
- Automated application screening
- Integration with ATS (Applicant Tracking System)
- Advanced analytics and reporting
- Bulk import/export functionality
