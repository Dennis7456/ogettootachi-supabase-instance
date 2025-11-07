# Conflict Resolution Interface

## Overview

The Conflict Resolution Interface provides a comprehensive admin interface for reviewing, managing, and resolving data conflicts between Hygraph CMS and Supabase. It includes a full audit trail and approval workflow for manual conflict resolution.

## Features

- **Conflict Detection**: Automatically detects and logs conflicts when data differs between systems
- **Manual Resolution**: Admin interface for reviewing and resolving conflicts
- **Approval Workflow**: Multi-step approval process with audit logging
- **Conflict History**: Complete audit trail of all conflict-related actions
- **Statistics Dashboard**: Real-time statistics on conflict status and trends

## Architecture

### Database Tables

#### conflict_resolutions
Stores all conflict resolution records with full conflict data:
- Conflict fields and values from both systems
- Resolution strategy and field-level decisions
- Status tracking (pending, approved, rejected, auto_resolved)
- Resolver information and timestamps

#### conflict_audit_logs
Complete audit trail for all conflict-related actions:
- Action type (detected, reviewed, resolved, approved, rejected, reopened)
- User information and timestamps
- State changes (before/after)
- IP address and user agent tracking

### Resolution Strategies

1. **hygraph_wins**: Accept all values from Hygraph CMS
2. **supabase_wins**: Accept all values from Supabase
3. **merge**: Merge both datasets (Hygraph takes precedence on conflicts)
4. **manual**: Field-by-field resolution with custom values

## API Endpoints

### List Conflicts

```http
GET /conflicts?status=pending&entityType=practice_area&limit=50&offset=0
```

**Query Parameters:**
- `status` (optional): Filter by status (pending, approved, rejected, auto_resolved)
- `entityType` (optional): Filter by entity type
- `fromDate` (optional): Filter conflicts created after this date
- `toDate` (optional): Filter conflicts created before this date
- `limit` (optional): Number of results per page (default: 50, max: 100)
- `offset` (optional): Pagination offset (default: 0)

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "entityType": "practice_area",
      "hygraphId": "hygraph-id",
      "supabaseId": "uuid",
      "conflictFields": ["name", "description"],
      "hygraphValues": {
        "name": "Corporate Law",
        "description": "Updated description"
      },
      "supabaseValues": {
        "name": "Corporate Law",
        "description": "Original description"
      },
      "status": "pending",
      "createdAt": "2024-11-07T10:00:00Z"
    }
  ],
  "pagination": {
    "total": 100,
    "limit": 50,
    "offset": 0
  }
}
```

### Get Conflict Statistics

```http
GET /conflicts/statistics
```

**Response:**
```json
{
  "success": true,
  "data": {
    "total": 150,
    "pending": 25,
    "approved": 100,
    "rejected": 15,
    "autoResolved": 10,
    "byEntityType": {
      "practice_area": 50,
      "team_member": 40,
      "insight": 30,
      "resource": 20,
      "job_posting": 10
    }
  }
}
```

### Get Specific Conflict

```http
GET /conflicts/:id
```

**Response:**
```json
{
  "success": true,
  "data": {
    "id": "uuid",
    "syncMetadataId": "uuid",
    "entityType": "practice_area",
    "hygraphId": "hygraph-id",
    "supabaseId": "uuid",
    "conflictFields": ["name", "description"],
    "hygraphValues": { ... },
    "supabaseValues": { ... },
    "resolutionStrategy": null,
    "status": "pending",
    "createdAt": "2024-11-07T10:00:00Z",
    "updatedAt": "2024-11-07T10:00:00Z"
  }
}
```

### Get Conflict Audit Log

```http
GET /conflicts/:id/audit-log
```

**Response:**
```json
{
  "success": true,
  "data": [
    {
      "id": "uuid",
      "conflictResolutionId": "uuid",
      "action": "detected",
      "performedBy": "system",
      "previousState": null,
      "newState": { "status": "pending" },
      "notes": null,
      "ipAddress": null,
      "userAgent": null,
      "createdAt": "2024-11-07T10:00:00Z"
    },
    {
      "id": "uuid",
      "conflictResolutionId": "uuid",
      "action": "resolved",
      "performedBy": "admin@example.com",
      "previousState": { "status": "pending" },
      "newState": { "status": "approved" },
      "notes": "Approved after review",
      "ipAddress": "192.168.1.1",
      "userAgent": "Mozilla/5.0...",
      "createdAt": "2024-11-07T11:00:00Z"
    }
  ]
}
```

### Resolve Conflict

```http
POST /conflicts/:id/resolve
Content-Type: application/json

{
  "resolutionStrategy": "manual",
  "fieldResolutions": {
    "name": "hygraph",
    "description": "Custom description value"
  },
  "resolvedBy": "admin@example.com",
  "notes": "Reviewed and approved with custom description"
}
```

**Request Body:**
- `resolutionStrategy` (required): One of: hygraph_wins, supabase_wins, merge, manual
- `fieldResolutions` (required for manual): Object mapping field names to resolution source or custom value
- `resolvedBy` (required): Email or identifier of the person resolving
- `notes` (optional): Additional notes about the resolution

**Response:**
```json
{
  "success": true,
  "message": "Conflict resolved successfully",
  "data": {
    "name": "Corporate Law",
    "description": "Custom description value"
  }
}
```

### Reject Conflict

```http
POST /conflicts/:id/reject
Content-Type: application/json

{
  "rejectedBy": "admin@example.com",
  "reason": "Insufficient information to resolve"
}
```

**Request Body:**
- `rejectedBy` (required): Email or identifier of the person rejecting
- `reason` (required): Reason for rejection

**Response:**
```json
{
  "success": true,
  "message": "Conflict rejected successfully"
}
```

## Usage Examples

### Automatic Conflict Detection

When the sync service detects a conflict, it automatically creates a conflict resolution record:

```typescript
// In SyncService
const conflictData: ConflictData = {
  entityType: EntityType.PRACTICE_AREA,
  hygraphId: 'hygraph-123',
  supabaseId: 'uuid-456',
  hygraphData: { name: 'Corporate Law', description: 'New description' },
  supabaseData: { name: 'Corporate Law', description: 'Old description' },
  conflictFields: ['description'],
  detectedAt: new Date()
};

await conflictResolutionService.createConflictResolution(
  conflictData,
  syncMetadataId
);
```

### Manual Resolution Workflow

1. **List pending conflicts**:
```bash
curl http://localhost:3000/conflicts?status=pending
```

2. **Review specific conflict**:
```bash
curl http://localhost:3000/conflicts/{conflict-id}
```

3. **Check audit history**:
```bash
curl http://localhost:3000/conflicts/{conflict-id}/audit-log
```

4. **Resolve conflict**:
```bash
curl -X POST http://localhost:3000/conflicts/{conflict-id}/resolve \
  -H "Content-Type: application/json" \
  -d '{
    "resolutionStrategy": "hygraph_wins",
    "resolvedBy": "admin@example.com",
    "notes": "Hygraph has the most recent data"
  }'
```

### Resolution Strategy Examples

#### Strategy: hygraph_wins
```json
{
  "resolutionStrategy": "hygraph_wins",
  "resolvedBy": "admin@example.com"
}
```
Result: All conflicting fields use Hygraph values

#### Strategy: supabase_wins
```json
{
  "resolutionStrategy": "supabase_wins",
  "resolvedBy": "admin@example.com"
}
```
Result: All conflicting fields use Supabase values

#### Strategy: merge
```json
{
  "resolutionStrategy": "merge",
  "resolvedBy": "admin@example.com"
}
```
Result: Merges both datasets, Hygraph takes precedence on conflicts

#### Strategy: manual (field-by-field)
```json
{
  "resolutionStrategy": "manual",
  "fieldResolutions": {
    "name": "hygraph",
    "description": "supabase",
    "displayOrder": 5
  },
  "resolvedBy": "admin@example.com"
}
```
Result: 
- `name` uses Hygraph value
- `description` uses Supabase value
- `displayOrder` uses custom value (5)

## Monitoring and Alerts

### Conflict Statistics

Monitor conflict trends using the statistics endpoint:

```bash
curl http://localhost:3000/conflicts/statistics
```

### Recommended Alerts

Set up alerts for:
- High number of pending conflicts (> 50)
- Conflicts older than 24 hours
- Repeated conflicts for the same entity
- High rejection rate (> 20%)

## Best Practices

1. **Review Regularly**: Check pending conflicts at least daily
2. **Document Decisions**: Always add notes when resolving conflicts
3. **Use Appropriate Strategy**: Choose the strategy that best fits the situation
4. **Monitor Patterns**: Look for recurring conflicts that might indicate sync issues
5. **Audit Trail**: Review audit logs for compliance and troubleshooting

## Security Considerations

- All conflict resolution actions are logged with user information
- IP addresses and user agents are tracked for audit purposes
- Only authenticated admin users should have access to conflict resolution endpoints
- Implement role-based access control (RBAC) for production deployments

## Troubleshooting

### Conflict Not Resolving

1. Check if conflict status is 'pending'
2. Verify resolution strategy is valid
3. For manual strategy, ensure all conflict fields have resolutions
4. Check audit log for error messages

### Missing Conflicts

1. Verify sync_metadata table has conflict_data
2. Check if conflicts were auto-resolved
3. Review sync service logs for conflict detection

### Performance Issues

1. Add indexes on frequently queried fields
2. Implement pagination for large result sets
3. Archive old resolved conflicts
4. Use caching for statistics queries

## Future Enhancements

- [ ] Bulk conflict resolution
- [ ] Conflict resolution templates
- [ ] Automated resolution rules based on patterns
- [ ] Email notifications for new conflicts
- [ ] Web UI dashboard for conflict management
- [ ] Conflict resolution analytics and reporting
