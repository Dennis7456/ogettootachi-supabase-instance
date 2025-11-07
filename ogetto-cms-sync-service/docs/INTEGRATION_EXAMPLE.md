# Conflict Resolution Integration Example

## Overview

This document provides code examples for integrating the Conflict Resolution Service into the synchronization workflow.

## Basic Integration

### 1. Detecting and Handling Conflicts

```typescript
import { ConflictDetectionService } from '../services/ConflictDetectionService';
import { ConflictResolutionService } from '../services/ConflictResolutionService';
import { EntityType } from '../types';

// In your sync operation
async function syncPracticeArea(hygraphId: string): Promise<SyncResult> {
  // Fetch data from both systems
  const hygraphData = await hygraphClient.getPracticeArea(hygraphId);
  const supabaseData = await supabaseClient.getPracticeArea(hygraphId);

  // Define fields to compare
  const fieldsToCompare = ['name', 'description', 'shortDescription', 'displayOrder'];

  // Detect conflicts
  const conflictFields = conflictDetectionService.detectConflicts(
    hygraphData,
    supabaseData,
    fieldsToCompare
  );

  if (conflictFields.length > 0) {
    // Check if should auto-resolve
    const autoResolve = conflictDetectionService.shouldAutoResolve(
      EntityType.PRACTICE_AREA,
      conflictFields
    );

    if (autoResolve.autoResolve) {
      // Auto-resolve the conflict
      const conflict = await conflictResolutionService.createConflictResolution(
        {
          entityType: EntityType.PRACTICE_AREA,
          hygraphId,
          supabaseId: supabaseData.id,
          hygraphData,
          supabaseData,
          conflictFields,
          detectedAt: new Date()
        },
        syncMetadataId
      );

      await conflictDetectionService.autoResolveConflict(
        conflict.id,
        autoResolve.strategy!
      );

      return {
        success: true,
        entityType: EntityType.PRACTICE_AREA,
        hygraphId,
        operation: 'update'
      };
    } else {
      // Create conflict for manual resolution
      await conflictDetectionService.handleConflict(
        EntityType.PRACTICE_AREA,
        hygraphId,
        supabaseData.id,
        hygraphData,
        supabaseData,
        conflictFields
      );

      return {
        success: false,
        entityType: EntityType.PRACTICE_AREA,
        hygraphId,
        operation: 'update',
        error: 'Conflict detected, requires manual resolution',
        conflictData: {
          entityType: EntityType.PRACTICE_AREA,
          hygraphId,
          supabaseId: supabaseData.id,
          hygraphData,
          supabaseData,
          conflictFields,
          detectedAt: new Date()
        }
      };
    }
  }

  // No conflicts, proceed with sync
  await supabaseClient.updatePracticeArea(hygraphId, hygraphData);

  return {
    success: true,
    entityType: EntityType.PRACTICE_AREA,
    hygraphId,
    operation: 'update'
  };
}
```

### 2. Initializing Services in Container

```typescript
// In container/index.ts
import { ConflictResolutionService } from '../services/ConflictResolutionService';
import { ConflictDetectionService } from '../services/ConflictDetectionService';

async initialize(): Promise<void> {
  // ... existing initialization ...

  // Register conflict resolution service
  const conflictResolutionService = new ConflictResolutionService(
    databaseManager.getPool(),
    logger
  );
  this.register('conflictResolutionService', conflictResolutionService);

  // Register conflict detection service
  const conflictDetectionService = new ConflictDetectionService(
    databaseManager.getPool(),
    logger,
    conflictResolutionService
  );
  this.register('conflictDetectionService', conflictDetectionService);

  // ... rest of initialization ...
}
```

### 3. Using in Webhook Handler

```typescript
// In services/WebhookHandler.ts
async handleHygraphUpdate(payload: HygraphWebhookPayload): Promise<void> {
  const entityType = this.mapTypeNameToEntityType(payload.data.__typename);
  const hygraphId = payload.data.id;

  try {
    // Attempt sync
    const result = await this.syncService.syncEntity(entityType, hygraphId);

    if (!result.success && result.conflictData) {
      // Conflict detected, log and notify
      logger.warn('Conflict detected during sync', {
        entityType,
        hygraphId,
        conflictFields: result.conflictData.conflictFields
      });

      // Optionally send notification
      await this.notifyAdmins({
        type: 'conflict_detected',
        entityType,
        hygraphId,
        conflictFields: result.conflictData.conflictFields
      });
    }
  } catch (error) {
    logger.error('Error handling Hygraph update', { error, hygraphId });
    throw error;
  }
}
```

## Advanced Usage

### Custom Auto-Resolution Rules

```typescript
// Extend ConflictDetectionService with custom rules
class CustomConflictDetectionService extends ConflictDetectionService {
  shouldAutoResolve(
    entityType: EntityType,
    conflictFields: string[]
  ): { autoResolve: boolean; strategy?: 'hygraph_wins' | 'supabase_wins' } {
    // Custom rule: Auto-resolve display order conflicts
    if (conflictFields.length === 1 && conflictFields[0] === 'displayOrder') {
      return { autoResolve: true, strategy: 'hygraph_wins' };
    }

    // Custom rule: Auto-resolve featured flag conflicts
    if (conflictFields.length === 1 && conflictFields[0] === 'featured') {
      return { autoResolve: true, strategy: 'hygraph_wins' };
    }

    // Fall back to default rules
    return super.shouldAutoResolve(entityType, conflictFields);
  }
}
```

### Batch Conflict Resolution

```typescript
async function resolvePendingConflicts(
  strategy: 'hygraph_wins' | 'supabase_wins',
  entityType?: EntityType
): Promise<void> {
  const filters: ConflictListFilters = {
    status: 'pending',
    entityType,
    limit: 100
  };

  const { conflicts } = await conflictResolutionService.listConflicts(filters);

  for (const conflict of conflicts) {
    try {
      await conflictResolutionService.resolveConflict({
        conflictId: conflict.id,
        resolutionStrategy: strategy,
        resolvedBy: 'batch-resolver',
        notes: `Batch resolved using ${strategy} strategy`
      });

      logger.info('Conflict resolved in batch', {
        conflictId: conflict.id,
        strategy
      });
    } catch (error) {
      logger.error('Failed to resolve conflict in batch', {
        conflictId: conflict.id,
        error
      });
    }
  }
}
```

### Scheduled Conflict Review

```typescript
import cron from 'node-cron';

// Run daily at 9 AM
cron.schedule('0 9 * * *', async () => {
  logger.info('Running daily conflict review');

  const statistics = await conflictResolutionService.getConflictStatistics();

  // Alert if too many pending conflicts
  if (statistics.pending > 50) {
    await sendAlert({
      type: 'high_pending_conflicts',
      count: statistics.pending,
      message: `${statistics.pending} conflicts pending resolution`
    });
  }

  // Auto-resolve old conflicts with simple rules
  const { conflicts } = await conflictResolutionService.listConflicts({
    status: 'pending',
    toDate: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) // 7 days old
  });

  for (const conflict of conflicts) {
    const autoResolve = conflictDetectionService.shouldAutoResolve(
      conflict.entityType,
      conflict.conflictFields
    );

    if (autoResolve.autoResolve) {
      await conflictDetectionService.autoResolveConflict(
        conflict.id,
        autoResolve.strategy!
      );
    }
  }
});
```

### Conflict Notification System

```typescript
interface ConflictNotification {
  type: 'conflict_detected' | 'conflict_resolved' | 'conflict_rejected';
  entityType: EntityType;
  hygraphId: string;
  conflictFields?: string[];
  resolvedBy?: string;
}

async function notifyAdmins(notification: ConflictNotification): Promise<void> {
  const admins = await getAdminEmails();

  const subject = `Sync Conflict: ${notification.type}`;
  const body = `
    A conflict has been ${notification.type.replace('conflict_', '')} for:
    
    Entity Type: ${notification.entityType}
    Hygraph ID: ${notification.hygraphId}
    ${notification.conflictFields ? `Conflict Fields: ${notification.conflictFields.join(', ')}` : ''}
    ${notification.resolvedBy ? `Resolved By: ${notification.resolvedBy}` : ''}
    
    View details: ${config.adminUrl}/conflicts/${notification.hygraphId}
  `;

  for (const admin of admins) {
    await sendEmail({
      to: admin,
      subject,
      body
    });
  }
}
```

## Testing

### Unit Test Example

```typescript
import { ConflictResolutionService } from '../services/ConflictResolutionService';
import { EntityType } from '../types';

describe('ConflictResolutionService', () => {
  let service: ConflictResolutionService;
  let mockDb: any;
  let mockLogger: any;

  beforeEach(() => {
    mockDb = {
      connect: jest.fn(),
      query: jest.fn()
    };
    mockLogger = {
      info: jest.fn(),
      error: jest.fn(),
      warn: jest.fn()
    };
    service = new ConflictResolutionService(mockDb, mockLogger);
  });

  it('should create conflict resolution record', async () => {
    const conflictData = {
      entityType: EntityType.PRACTICE_AREA,
      hygraphId: 'hygraph-123',
      supabaseId: 'uuid-456',
      hygraphData: { name: 'Corporate Law', description: 'New' },
      supabaseData: { name: 'Corporate Law', description: 'Old' },
      conflictFields: ['description'],
      detectedAt: new Date()
    };

    mockDb.connect.mockResolvedValue({
      query: jest.fn().mockResolvedValue({
        rows: [{
          id: 'conflict-uuid',
          ...conflictData
        }]
      }),
      release: jest.fn()
    });

    const result = await service.createConflictResolution(
      conflictData,
      'sync-metadata-uuid'
    );

    expect(result.id).toBe('conflict-uuid');
    expect(result.status).toBe('pending');
  });

  it('should resolve conflict with hygraph_wins strategy', async () => {
    const request = {
      conflictId: 'conflict-uuid',
      resolutionStrategy: 'hygraph_wins' as const,
      resolvedBy: 'admin@test.com'
    };

    mockDb.connect.mockResolvedValue({
      query: jest.fn()
        .mockResolvedValueOnce({ rows: [{ /* conflict data */ }] })
        .mockResolvedValueOnce({ rows: [{ /* updated conflict */ }] }),
      release: jest.fn()
    });

    const result = await service.resolveConflict(request);

    expect(result.success).toBe(true);
  });
});
```

### Integration Test Example

```typescript
describe('Conflict Resolution Integration', () => {
  it('should detect and create conflict during sync', async () => {
    // Setup: Create data in both systems with conflicts
    await hygraphClient.createPracticeArea({
      id: 'test-123',
      name: 'Test Area',
      description: 'Hygraph description'
    });

    await supabaseClient.createPracticeArea({
      hygraph_id: 'test-123',
      name: 'Test Area',
      description: 'Supabase description'
    });

    // Execute: Trigger sync
    const result = await syncService.syncPracticeArea('test-123');

    // Verify: Conflict was detected
    expect(result.success).toBe(false);
    expect(result.conflictData).toBeDefined();
    expect(result.conflictData?.conflictFields).toContain('description');

    // Verify: Conflict record was created
    const conflicts = await conflictResolutionService.listConflicts({
      status: 'pending'
    });

    expect(conflicts.conflicts.length).toBeGreaterThan(0);
    expect(conflicts.conflicts[0].hygraphId).toBe('test-123');
  });
});
```

## Best Practices

1. **Always Log Conflicts**: Log all conflict detections for audit trail
2. **Use Auto-Resolution Wisely**: Only auto-resolve when rules are clear
3. **Document Decisions**: Add detailed notes when resolving manually
4. **Monitor Patterns**: Track recurring conflicts to improve sync logic
5. **Test Thoroughly**: Test conflict scenarios in development
6. **Handle Errors Gracefully**: Don't let conflicts break the sync process
7. **Notify Appropriately**: Alert admins for critical conflicts only

## Common Patterns

### Pattern 1: Content Authority

```typescript
// Hygraph is authoritative for content
if (entityType === EntityType.INSIGHT || entityType === EntityType.RESOURCE) {
  return { autoResolve: true, strategy: 'hygraph_wins' };
}
```

### Pattern 2: Auth Authority

```typescript
// Supabase is authoritative for authentication
if (entityType === EntityType.TEAM_MEMBER && conflictFields.includes('email')) {
  return { autoResolve: true, strategy: 'supabase_wins' };
}
```

### Pattern 3: Timestamp-Based Resolution

```typescript
// Use most recent update
if (hygraphData.updatedAt > supabaseData.updatedAt) {
  return { autoResolve: true, strategy: 'hygraph_wins' };
} else {
  return { autoResolve: true, strategy: 'supabase_wins' };
}
```

## Troubleshooting

### Issue: Conflicts Not Being Detected

**Solution**: Verify field comparison logic includes all relevant fields

```typescript
const fieldsToCompare = [
  'name',
  'description',
  'shortDescription',
  'displayOrder',
  'featured',
  'active'
];
```

### Issue: Auto-Resolution Not Working

**Solution**: Check auto-resolution rules and ensure they match your use case

```typescript
// Add logging to debug
logger.debug('Checking auto-resolution', {
  entityType,
  conflictFields,
  autoResolve: conflictDetectionService.shouldAutoResolve(entityType, conflictFields)
});
```

### Issue: Performance Degradation

**Solution**: Implement caching and batch processing

```typescript
// Cache conflict detection results
const cacheKey = `conflict:${entityType}:${hygraphId}`;
const cached = await redis.get(cacheKey);
if (cached) return JSON.parse(cached);
```
