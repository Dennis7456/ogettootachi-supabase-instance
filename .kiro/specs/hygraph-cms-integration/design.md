# Design Document: Hygraph CMS Integration

## Overview

This design implements a dual-backend architecture where Hygraph serves as a headless CMS for public content management while Supabase handles authentication, private data, and transactional operations. The system ensures data consistency through a sophisticated synchronization service that maintains referential integrity across both platforms.

### Key Design Principles

- **Separation of Concerns**: Public content in Hygraph, private data in Supabase
- **Single Source of Truth**: Each data type has a designated authoritative system
- **Eventual Consistency**: Real-time synchronization with conflict resolution
- **Fail-Safe Operations**: Robust error handling and rollback mechanisms

## Architecture

### System Components

```mermaid
graph TB
    subgraph "Frontend Layer"
        WEB[Web Application]
        ADMIN[Admin Dashboard]
    end
    
    subgraph "API Gateway"
        GQL[GraphQL Gateway]
        REST[REST API Gateway]
    end
    
    subgraph "Content Management"
        HG[Hygraph CMS]
        HG_API[Hygraph API]
    end
    
    subgraph "Authentication & Private Data"
        SB[Supabase]
        SB_API[Supabase API]
        SB_AUTH[Supabase Auth]
    end
    
    subgraph "Synchronization Layer"
        SYNC[Content Sync Service]
        WEBHOOK[Webhook Handler]
        QUEUE[Message Queue]
        CACHE[Redis Cache]
    end
    
    subgraph "External Services"
        EMAIL[Email Service]
        STORAGE[File Storage]
    end
    
    WEB --> GQL
    ADMIN --> REST
    GQL --> HG_API
    GQL --> SB_API
    REST --> SB_API
    
    HG --> WEBHOOK
    SB --> WEBHOOK
    WEBHOOK --> SYNC
    SYNC --> QUEUE
    SYNC --> CACHE
    
    SYNC --> HG_API
    SYNC --> SB_API
    SYNC --> EMAIL
    
    HG_API --> STORAGE
```

### Data Flow Architecture

1. **Content Creation Flow**: Hygraph → Webhook → Sync Service → Supabase
2. **User Interaction Flow**: Frontend → Supabase → Sync Service → Hygraph (if needed)
3. **Synchronization Flow**: Bidirectional with conflict resolution and retry mechanisms

## Components and Interfaces

### 1. Hygraph CMS Schema

#### Content Types

**Practice Areas**
```graphql
type PracticeArea {
  id: ID!
  name: String!
  slug: String! @unique
  description: RichText
  shortDescription: String
  icon: Asset
  featured: Boolean
  displayOrder: Int
  supabaseId: String @unique
  createdAt: DateTime!
  updatedAt: DateTime!
}
```

**Team Members**
```graphql
type TeamMember {
  id: ID!
  email: String! @unique
  firstName: String!
  lastName: String!
  title: String!
  bio: RichText
  profileImage: Asset
  practiceAreas: [PracticeArea!]!
  education: [Education!]!
  experience: [Experience!]!
  publications: [Publication!]!
  displayOrder: Int
  featured: Boolean
  supabaseUserId: String @unique
  createdAt: DateTime!
  updatedAt: DateTime!
}
```

**Insights (Articles/Blog Posts)**
```graphql
type Insight {
  id: ID!
  title: String!
  slug: String! @unique
  excerpt: String
  content: RichText!
  featuredImage: Asset
  author: TeamMember!
  practiceAreas: [PracticeArea!]!
  tags: [String!]!
  publishedAt: DateTime
  status: InsightStatus!
  seoTitle: String
  seoDescription: String
  supabaseId: String @unique
  createdAt: DateTime!
  updatedAt: DateTime!
}

enum InsightStatus {
  DRAFT
  PUBLISHED
  ARCHIVED
}
```

**Resources**
```graphql
type Resource {
  id: ID!
  title: String!
  slug: String! @unique
  description: RichText
  resourceType: ResourceType!
  file: Asset
  downloadCount: Int
  practiceAreas: [PracticeArea!]!
  accessLevel: AccessLevel!
  supabaseId: String @unique
  createdAt: DateTime!
  updatedAt: DateTime!
}

enum ResourceType {
  WHITEPAPER
  CASE_STUDY
  LEGAL_GUIDE
  FORM
  CHECKLIST
}

enum AccessLevel {
  PUBLIC
  REGISTERED
  PREMIUM
}
```

**Job Postings**
```graphql
type JobPosting {
  id: ID!
  title: String!
  slug: String! @unique
  description: RichText!
  requirements: RichText
  location: String!
  employmentType: EmploymentType!
  salaryRange: String
  practiceArea: PracticeArea
  applicationDeadline: DateTime
  status: JobStatus!
  supabaseId: String @unique
  createdAt: DateTime!
  updatedAt: DateTime!
}

enum EmploymentType {
  FULL_TIME
  PART_TIME
  CONTRACT
  INTERNSHIP
}

enum JobStatus {
  ACTIVE
  PAUSED
  CLOSED
}
```

### 2. Supabase Database Schema

#### Core Tables

**sync_metadata**
```sql
CREATE TABLE sync_metadata (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hygraph_id TEXT NOT NULL,
  supabase_id UUID,
  entity_type TEXT NOT NULL,
  last_synced_at TIMESTAMPTZ DEFAULT NOW(),
  sync_status TEXT DEFAULT 'synced',
  conflict_data JSONB,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(hygraph_id, entity_type)
);
```

**practice_areas**
```sql
CREATE TABLE practice_areas (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  hygraph_id TEXT UNIQUE NOT NULL,
  name TEXT NOT NULL,
  slug TEXT UNIQUE NOT NULL,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

**team_members**
```sql
CREATE TABLE team_members (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID REFERENCES auth.users(id),
  hygraph_id TEXT UNIQUE NOT NULL,
  email TEXT UNIQUE NOT NULL,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  active BOOLEAN DEFAULT true,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

**contact_messages**
```sql
CREATE TABLE contact_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT NOT NULL,
  phone TEXT,
  company TEXT,
  message TEXT NOT NULL,
  practice_area_id UUID REFERENCES practice_areas(id),
  status TEXT DEFAULT 'new',
  assigned_to UUID REFERENCES team_members(id),
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

**appointments**
```sql
CREATE TABLE appointments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  client_name TEXT NOT NULL,
  client_email TEXT NOT NULL,
  client_phone TEXT,
  practice_area_id UUID REFERENCES practice_areas(id),
  team_member_id UUID REFERENCES team_members(id),
  preferred_date DATE NOT NULL,
  preferred_time TIME NOT NULL,
  message TEXT,
  status TEXT DEFAULT 'pending',
  confirmed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW()
);
```

**job_applications**
```sql
CREATE TABLE job_applications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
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

**insights_analytics**
```sql
CREATE TABLE insights_analytics (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  insight_hygraph_id TEXT NOT NULL,
  view_count INTEGER DEFAULT 0,
  unique_views INTEGER DEFAULT 0,
  last_viewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ DEFAULT NOW(),
  updated_at TIMESTAMPTZ DEFAULT NOW(),
  UNIQUE(insight_hygraph_id)
);
```

**resource_downloads**
```sql
CREATE TABLE resource_downloads (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  resource_hygraph_id TEXT NOT NULL,
  user_email TEXT,
  user_ip INET,
  download_count INTEGER DEFAULT 1,
  downloaded_at TIMESTAMPTZ DEFAULT NOW()
);
```

### 3. Content Synchronization Service

#### Core Service Architecture

```typescript
interface SyncService {
  // Webhook handlers
  handleHygraphWebhook(payload: HygraphWebhookPayload): Promise<void>;
  handleSupabaseWebhook(payload: SupabaseWebhookPayload): Promise<void>;
  
  // Synchronization operations
  syncPracticeArea(hygraphId: string): Promise<SyncResult>;
  syncTeamMember(hygraphId: string): Promise<SyncResult>;
  syncInsight(hygraphId: string): Promise<SyncResult>;
  syncResource(hygraphId: string): Promise<SyncResult>;
  syncJobPosting(hygraphId: string): Promise<SyncResult>;
  
  // Conflict resolution
  resolveConflict(conflictData: ConflictData): Promise<ResolutionResult>;
  
  // Validation
  validateDataIntegrity(): Promise<ValidationReport>;
}
```

#### Synchronization Strategies

**1. Practice Areas Sync**
- Hygraph is authoritative for content (name, description, display order)
- Supabase tracks usage analytics and appointment associations
- Bidirectional sync with Hygraph taking precedence for content updates

**2. Team Members Sync**
- Supabase auth.users is authoritative for email and authentication
- Hygraph is authoritative for public profile content
- Email serves as the linking key between systems

**3. Content Sync (Insights/Resources)**
- Hygraph is authoritative for all content
- Supabase tracks analytics, downloads, and user interactions
- One-way sync from Hygraph to Supabase for metadata

**4. User Submissions Sync**
- Supabase is authoritative for all private user data
- Hygraph content referenced via foreign keys
- No sync of private data to Hygraph

## Data Models

### Reference Key Management

```typescript
interface ReferenceMapping {
  hygraphId: string;
  supabaseId: string;
  entityType: EntityType;
  lastSynced: Date;
  syncStatus: SyncStatus;
}

enum EntityType {
  PRACTICE_AREA = 'practice_area',
  TEAM_MEMBER = 'team_member',
  INSIGHT = 'insight',
  RESOURCE = 'resource',
  JOB_POSTING = 'job_posting'
}

enum SyncStatus {
  SYNCED = 'synced',
  PENDING = 'pending',
  CONFLICT = 'conflict',
  ERROR = 'error'
}
```

### Conflict Resolution Model

```typescript
interface ConflictData {
  entityType: EntityType;
  hygraphId: string;
  supabaseId: string;
  hygraphData: any;
  supabaseData: any;
  conflictFields: string[];
  detectedAt: Date;
}

interface ResolutionStrategy {
  strategy: 'hygraph_wins' | 'supabase_wins' | 'merge' | 'manual';
  fieldResolutions: Record<string, 'hygraph' | 'supabase' | 'custom'>;
}
```

## Error Handling

### Retry Mechanisms

1. **Exponential Backoff**: 1s, 2s, 4s, 8s, 16s maximum intervals
2. **Dead Letter Queue**: Failed operations after 5 retries
3. **Circuit Breaker**: Temporary service isolation on repeated failures
4. **Graceful Degradation**: Read-only mode during sync failures

### Error Categories

- **Network Errors**: Automatic retry with backoff
- **Authentication Errors**: Immediate alert, manual intervention required
- **Data Validation Errors**: Log and skip, continue processing
- **Conflict Errors**: Queue for manual resolution
- **Schema Errors**: Stop processing, immediate alert

## Testing Strategy

### Unit Testing
- Individual sync operations
- Conflict resolution algorithms
- Data validation functions
- Webhook payload processing

### Integration Testing
- End-to-end sync workflows
- Webhook delivery and processing
- Database transaction integrity
- API rate limiting and error handling

### Performance Testing
- Sync service throughput under load
- Database query optimization
- Webhook processing latency
- Memory usage during bulk operations

### Disaster Recovery Testing
- Service failure scenarios
- Data corruption recovery
- Rollback procedures
- Cross-system consistency validation

## Security Considerations

### API Security
- JWT token validation for all API calls
- Rate limiting per client/IP
- Request payload validation and sanitization
- CORS configuration for frontend access

### Data Protection
- Encryption at rest for sensitive data
- TLS 1.3 for all API communications
- PII data isolation in Supabase only
- Audit logging for all data modifications

### Access Control
- Role-based permissions in both systems
- Service account authentication for sync operations
- Webhook signature verification
- API key rotation procedures

## Performance Optimization

### Caching Strategy
- Redis cache for frequently accessed reference mappings
- CDN caching for Hygraph content delivery
- Database query result caching
- Webhook payload deduplication

### Database Optimization
- Indexed foreign key relationships
- Partitioned tables for high-volume data
- Connection pooling for sync service
- Query optimization for complex joins

### Monitoring and Alerting
- Real-time sync status dashboard
- Performance metrics collection
- Error rate monitoring
- Automated alerting for critical failures