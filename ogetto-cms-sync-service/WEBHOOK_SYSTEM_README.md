# Webhook Handling System

## Overview

The webhook handling system provides a robust infrastructure for receiving, processing, and queuing synchronization operations triggered by webhooks from Hygraph CMS and Supabase.

## Components

### 1. Webhook Receiver Endpoints (`src/routes/webhooks.ts`)

Two main webhook endpoints:

- **POST /webhooks/hygraph** - Receives webhooks from Hygraph CMS
- **POST /webhooks/supabase** - Receives webhooks from Supabase
- **GET /webhooks/status** - Check webhook processing status

All endpoints include:
- Signature verification
- Payload validation
- Request logging
- Async processing with immediate acknowledgment (202 Accepted)

### 2. Webhook Handler Service (`src/services/WebhookHandler.ts`)

Processes incoming webhooks and routes them to appropriate sync handlers:

**Features:**
- Payload parsing for both Hygraph and Supabase formats
- Entity type mapping (PracticeArea, TeamMember, Insight, Resource, JobPosting)
- Duplicate event detection and filtering
- Event routing to queue service
- Priority-based job scheduling

**Event Processing:**
- Delete operations: Priority 1 (High)
- Create operations: Priority 2 (Medium-high)
- Update operations: Priority 3 (Normal)

### 3. Queue Service (`src/services/QueueService.ts`)

Redis-based message queue using Bull for async processing:

**Features:**
- Configurable retry mechanism with exponential backoff
- Dead letter queue for failed operations
- Job concurrency control (5 concurrent jobs)
- Queue monitoring and statistics
- Job lifecycle event handlers

**Queue Operations:**
- Add sync jobs with priority
- Retry failed jobs
- Pause/resume processing
- Clear completed jobs
- View failed and dead letter jobs

### 4. Middleware

#### Authentication (`src/middleware/webhookAuth.ts`)
- HMAC SHA256 signature verification for Hygraph webhooks
- HMAC SHA256 signature verification for Supabase webhooks
- Configurable webhook secrets via environment variables

#### Validation (`src/middleware/validation.ts`)
- Joi-based payload validation
- Hygraph webhook schema validation
- Supabase webhook schema validation

#### Request Logging (`src/middleware/requestLogger.ts`)
- Request/response logging
- Duration tracking
- IP and user agent logging

#### Error Handling (`src/middleware/errorHandler.ts`)
- Global error handling
- Structured error responses
- Error logging with context

## API Endpoints

### Webhook Endpoints

```
POST /webhooks/hygraph
POST /webhooks/supabase
GET /webhooks/status
```

### Queue Management Endpoints

```
GET /queue/status              - Get queue statistics
GET /queue/failed?limit=10     - Get failed jobs
GET /queue/dead-letter?limit=10 - Get dead letter jobs
POST /queue/retry/:jobId       - Retry a specific job
POST /queue/pause              - Pause queue processing
POST /queue/resume             - Resume queue processing
POST /queue/clear-completed    - Clear completed jobs
```

## Configuration

Environment variables required:

```bash
# Webhook Secrets
HYGRAPH_WEBHOOK_SECRET=your-hygraph-webhook-secret
SUPABASE_WEBHOOK_SECRET=your-supabase-webhook-secret

# Redis Configuration
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=optional-password

# Sync Configuration
SYNC_RETRY_ATTEMPTS=3
SYNC_RETRY_DELAY_MS=1000
SYNC_MAX_RETRY_DELAY_MS=16000
SYNC_TIMEOUT_MS=30000
```

## Webhook Payload Formats

### Hygraph Webhook Payload

```json
{
  "operation": "create|update|delete|publish|unpublish",
  "data": {
    "__typename": "PracticeArea",
    "id": "hygraph-id",
    ...
  },
  "previousValues": {
    ...
  }
}
```

### Supabase Webhook Payload

```json
{
  "type": "INSERT|UPDATE|DELETE",
  "table": "practice_areas",
  "record": {
    "id": "uuid",
    ...
  },
  "old_record": {
    ...
  }
}
```

## Queue Job Data Structure

```typescript
{
  entityType: EntityType;
  entityId: string;
  operation: string;
  source: 'hygraph' | 'supabase';
  payload: any;
  priority?: number;
  timestamp: Date;
  retryCount?: number;
}
```

## Error Handling

### Retry Strategy
- Exponential backoff: 1s, 2s, 4s, 8s, 16s (max)
- Maximum 3 retry attempts (configurable)
- Failed jobs moved to dead letter queue after exhausting retries

### Circuit Breaker
- Prevents cascading failures
- Opens after threshold failures
- Auto-recovery with half-open state

## Monitoring

### Queue Statistics
- Waiting jobs count
- Active jobs count
- Completed jobs count
- Failed jobs count
- Delayed jobs count
- Dead letter jobs count

### Event Tracking
- Processed events cache (prevents duplicates)
- Automatic cleanup every 5 minutes
- Event deduplication based on source, entity type, ID, and operation

## Usage Example

### Setting up Hygraph Webhook

1. In Hygraph dashboard, go to Webhooks
2. Create new webhook with URL: `https://your-domain.com/webhooks/hygraph`
3. Add secret header: `gcms-signature: your-secret`
4. Select events to trigger webhook

### Setting up Supabase Webhook

1. In Supabase dashboard, go to Database > Webhooks
2. Create new webhook with URL: `https://your-domain.com/webhooks/supabase`
3. Add header: `x-supabase-signature: your-secret`
4. Select tables and events to trigger webhook

## Testing

### Health Check
```bash
curl http://localhost:3001/health
```

### Queue Status
```bash
curl http://localhost:3001/queue/status
```

### Manual Webhook Test
```bash
curl -X POST http://localhost:3001/webhooks/hygraph \
  -H "Content-Type: application/json" \
  -H "gcms-signature: your-signature" \
  -d '{
    "operation": "create",
    "data": {
      "__typename": "PracticeArea",
      "id": "test-id",
      "name": "Test Practice Area"
    }
  }'
```

## Architecture Benefits

1. **Decoupled Processing**: Webhooks return immediately, processing happens asynchronously
2. **Reliability**: Automatic retries with exponential backoff
3. **Scalability**: Queue-based processing with configurable concurrency
4. **Observability**: Comprehensive logging and monitoring
5. **Fault Tolerance**: Dead letter queue for failed operations
6. **Security**: Signature verification for all webhooks
7. **Duplicate Prevention**: Event deduplication mechanism

## Next Steps

- Implement entity-specific synchronization handlers (Task 6)
- Add conflict resolution system (Task 7)
- Set up monitoring and alerting (Task 10)
- Write comprehensive tests (Task 10.3)
