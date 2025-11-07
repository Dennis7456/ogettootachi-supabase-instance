import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { Pool } from 'pg';
import winston from 'winston';
import { ConflictDetectionService } from '../ConflictDetectionService';
import { ConflictResolutionService } from '../ConflictResolutionService';
import { EntityType } from '../../types';

/**
 * Performance tests for conflict resolution under high load
 * These tests verify system behavior with large numbers of conflicts
 */
describe('Conflict Resolution Performance', () => {
  let db: Pool;
  let logger: winston.Logger;
  let conflictResolutionService: ConflictResolutionService;
  let conflictDetectionService: ConflictDetectionService;

  beforeAll(() => {
    db = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME || 'test_db',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres',
      max: 20 // Increase pool size for performance tests
    });

    logger = winston.createLogger({
      level: 'error',
      transports: [new winston.transports.Console({ silent: true })]
    });

    conflictResolutionService = new ConflictResolutionService(db, logger);
    conflictDetectionService = new ConflictDetectionService(
      db,
      logger,
      conflictResolutionService
    );
  });

  afterAll(async () => {
    await db.end();
  });

  beforeEach(async () => {
    await db.query('DELETE FROM conflict_audit_logs');
    await db.query('DELETE FROM conflict_resolutions');
    await db.query('DELETE FROM sync_metadata');
  });

  describe('High Volume Conflict Detection', () => {
    it('should detect conflicts in large datasets efficiently', () => {
      const startTime = Date.now();
      const iterations = 1000;

      for (let i = 0; i < iterations; i++) {
        const hygraphData = {
          name: `Item ${i}`,
          description: `Description ${i}`,
          value: i
        };
        const supabaseData = {
          name: `Item ${i}`,
          description: `Different Description ${i}`,
          value: i + 1
        };

        const conflicts = conflictDetectionService.detectConflicts(
          hygraphData,
          supabaseData,
          ['name', 'description', 'value']
        );

        expect(conflicts).toEqual(['description', 'value']);
      }

      const duration = Date.now() - startTime;
      const avgTime = duration / iterations;

      // Should process each conflict detection in less than 1ms on average
      expect(avgTime).toBeLessThan(1);
    });

    it('should handle complex object comparisons efficiently', () => {
      const startTime = Date.now();
      const iterations = 500;

      for (let i = 0; i < iterations; i++) {
        const hygraphData = {
          metadata: {
            tags: ['tag1', 'tag2', 'tag3'],
            settings: { enabled: true, priority: i }
          },
          content: { title: `Title ${i}`, body: 'Content' }
        };
        const supabaseData = {
          metadata: {
            tags: ['tag1', 'tag2', 'tag4'],
            settings: { enabled: true, priority: i }
          },
          content: { title: `Title ${i}`, body: 'Different Content' }
        };

        const conflicts = conflictDetectionService.detectConflicts(
          hygraphData,
          supabaseData,
          ['metadata', 'content']
        );

        expect(conflicts.length).toBeGreaterThan(0);
      }

      const duration = Date.now() - startTime;
      const avgTime = duration / iterations;

      // Complex comparisons should still be fast
      expect(avgTime).toBeLessThan(5);
    });
  });

  describe('Bulk Conflict Creation', () => {
    it('should create multiple conflicts efficiently', async () => {
      const conflictCount = 50;
      const startTime = Date.now();

      // Create sync metadata records
      const syncIds: string[] = [];
      for (let i = 0; i < conflictCount; i++) {
        const result = await db.query(
          `INSERT INTO sync_metadata (hygraph_id, supabase_id, entity_type, sync_status)
           VALUES ($1, $2, $3, $4)
           RETURNING id`,
          [`hygraph-bulk-${i}`, `supabase-bulk-${i}`, EntityType.PRACTICE_AREA, 'synced']
        );
        syncIds.push(result.rows[0].id);
      }

      // Create conflicts
      for (let i = 0; i < conflictCount; i++) {
        await conflictDetectionService.handleConflict(
          EntityType.PRACTICE_AREA,
          `hygraph-bulk-${i}`,
          `supabase-bulk-${i}`,
          { name: `Test ${i}`, description: `Hygraph ${i}` },
          { name: `Test ${i}`, description: `Supabase ${i}` },
          ['description']
        );
      }

      const duration = Date.now() - startTime;
      const avgTime = duration / conflictCount;

      // Should create each conflict in reasonable time
      expect(avgTime).toBeLessThan(100); // 100ms per conflict

      // Verify all conflicts were created
      const conflicts = await conflictResolutionService.listConflicts({ limit: 100 });
      expect(conflicts.total).toBe(conflictCount);
    }, 30000); // 30 second timeout for bulk operations

    it('should handle concurrent conflict creation', async () => {
      const conflictCount = 20;

      // Create sync metadata records
      const syncPromises = [];
      for (let i = 0; i < conflictCount; i++) {
        syncPromises.push(
          db.query(
            `INSERT INTO sync_metadata (hygraph_id, supabase_id, entity_type, sync_status)
             VALUES ($1, $2, $3, $4)
             RETURNING id`,
            [`hygraph-concurrent-${i}`, `supabase-concurrent-${i}`, EntityType.INSIGHT, 'synced']
          )
        );
      }
      await Promise.all(syncPromises);

      // Create conflicts concurrently
      const startTime = Date.now();
      const conflictPromises = [];
      for (let i = 0; i < conflictCount; i++) {
        conflictPromises.push(
          conflictDetectionService.handleConflict(
            EntityType.INSIGHT,
            `hygraph-concurrent-${i}`,
            `supabase-concurrent-${i}`,
            { title: `Test ${i}`, content: `Hygraph ${i}` },
            { title: `Test ${i}`, content: `Supabase ${i}` },
            ['content']
          )
        );
      }
      await Promise.all(conflictPromises);

      const duration = Date.now() - startTime;

      // Concurrent operations should be faster than sequential
      expect(duration).toBeLessThan(conflictCount * 50); // Should be much faster than sequential

      // Verify all conflicts were created
      const conflicts = await conflictResolutionService.listConflicts({
        entityType: EntityType.INSIGHT,
        limit: 100
      });
      expect(conflicts.total).toBe(conflictCount);
    }, 20000);
  });

  describe('Conflict Resolution Performance', () => {
    it('should resolve multiple conflicts efficiently', async () => {
      const conflictCount = 30;

      // Setup: Create conflicts
      for (let i = 0; i < conflictCount; i++) {
        await db.query(
          `INSERT INTO sync_metadata (hygraph_id, supabase_id, entity_type, sync_status)
           VALUES ($1, $2, $3, $4)`,
          [`hygraph-resolve-${i}`, `supabase-resolve-${i}`, EntityType.RESOURCE, 'synced']
        );

        await conflictDetectionService.handleConflict(
          EntityType.RESOURCE,
          `hygraph-resolve-${i}`,
          `supabase-resolve-${i}`,
          { title: `Resource ${i}`, description: `Hygraph ${i}` },
          { title: `Resource ${i}`, description: `Supabase ${i}` },
          ['description']
        );
      }

      // Get all conflicts
      const conflicts = await conflictResolutionService.listConflicts({ limit: 100 });

      // Resolve conflicts
      const startTime = Date.now();
      const resolutionPromises = conflicts.conflicts.map(conflict =>
        conflictResolutionService.resolveConflict({
          conflictId: conflict.id,
          resolutionStrategy: 'hygraph_wins',
          resolvedBy: 'performance-test@example.com'
        })
      );
      const results = await Promise.all(resolutionPromises);

      const duration = Date.now() - startTime;
      const avgTime = duration / conflictCount;

      // All resolutions should succeed
      expect(results.every(r => r.success)).toBe(true);

      // Should resolve each conflict in reasonable time
      expect(avgTime).toBeLessThan(200); // 200ms per resolution
    }, 30000);
  });

  describe('Query Performance', () => {
    it('should list conflicts efficiently with filters', async () => {
      // Create diverse set of conflicts
      const entityTypes = [
        EntityType.PRACTICE_AREA,
        EntityType.TEAM_MEMBER,
        EntityType.INSIGHT,
        EntityType.RESOURCE
      ];

      for (let i = 0; i < 100; i++) {
        const entityType = entityTypes[i % entityTypes.length];
        await db.query(
          `INSERT INTO sync_metadata (hygraph_id, supabase_id, entity_type, sync_status)
           VALUES ($1, $2, $3, $4)`,
          [`hygraph-query-${i}`, `supabase-query-${i}`, entityType, 'synced']
        );

        await conflictDetectionService.handleConflict(
          entityType,
          `hygraph-query-${i}`,
          `supabase-query-${i}`,
          { field: `Value ${i}` },
          { field: `Different ${i}` },
          ['field']
        );
      }

      // Test various query patterns
      const startTime = Date.now();

      await conflictResolutionService.listConflicts({ limit: 50, offset: 0 });
      await conflictResolutionService.listConflicts({ status: 'pending' });
      await conflictResolutionService.listConflicts({ entityType: EntityType.INSIGHT });
      await conflictResolutionService.listConflicts({
        entityType: EntityType.PRACTICE_AREA,
        status: 'pending',
        limit: 20
      });

      const duration = Date.now() - startTime;

      // All queries should complete quickly
      expect(duration).toBeLessThan(500); // 500ms for all queries
    }, 20000);

    it('should retrieve statistics efficiently', async () => {
      // Create conflicts
      for (let i = 0; i < 50; i++) {
        await db.query(
          `INSERT INTO sync_metadata (hygraph_id, supabase_id, entity_type, sync_status)
           VALUES ($1, $2, $3, $4)`,
          [`hygraph-stats-${i}`, `supabase-stats-${i}`, EntityType.PRACTICE_AREA, 'synced']
        );

        await conflictDetectionService.handleConflict(
          EntityType.PRACTICE_AREA,
          `hygraph-stats-${i}`,
          `supabase-stats-${i}`,
          { field: `Value ${i}` },
          { field: `Different ${i}` },
          ['field']
        );
      }

      // Measure statistics query performance
      const startTime = Date.now();
      const stats = await conflictResolutionService.getConflictStatistics();
      const duration = Date.now() - startTime;

      expect(stats.total).toBe(50);
      expect(duration).toBeLessThan(100); // Should be very fast
    }, 15000);
  });

  describe('Auto-Resolution Performance', () => {
    it('should auto-resolve conflicts efficiently', async () => {
      const conflictCount = 40;

      // Create conflicts that should auto-resolve
      for (let i = 0; i < conflictCount; i++) {
        await db.query(
          `INSERT INTO sync_metadata (hygraph_id, supabase_id, entity_type, sync_status)
           VALUES ($1, $2, $3, $4)`,
          [`hygraph-auto-${i}`, `supabase-auto-${i}`, EntityType.INSIGHT, 'synced']
        );

        await conflictDetectionService.handleConflict(
          EntityType.INSIGHT,
          `hygraph-auto-${i}`,
          `supabase-auto-${i}`,
          { title: `Insight ${i}`, content: `Hygraph ${i}` },
          { title: `Insight ${i}`, content: `Supabase ${i}` },
          ['content']
        );
      }

      // Get conflicts
      const conflicts = await conflictResolutionService.listConflicts({ limit: 100 });

      // Auto-resolve all
      const startTime = Date.now();
      const autoResolvePromises = conflicts.conflicts.map(conflict =>
        conflictDetectionService.autoResolveConflict(conflict.id, 'hygraph_wins')
      );
      await Promise.all(autoResolvePromises);

      const duration = Date.now() - startTime;
      const avgTime = duration / conflictCount;

      // Should auto-resolve quickly
      expect(avgTime).toBeLessThan(150); // 150ms per auto-resolution

      // Verify all resolved
      const remaining = await conflictResolutionService.listConflicts({ status: 'pending' });
      expect(remaining.total).toBe(0);
    }, 25000);
  });
});
