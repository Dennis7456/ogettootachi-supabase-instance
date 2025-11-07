import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { Pool } from 'pg';
import winston from 'winston';
import { ConflictDetectionService } from '../ConflictDetectionService';
import { ConflictResolutionService } from '../ConflictResolutionService';
import { EntityType } from '../../types';

/**
 * Integration tests for conflict resolution workflow
 * These tests verify the complete flow from detection to resolution
 */
describe('Conflict Resolution Integration', () => {
  let db: Pool;
  let logger: winston.Logger;
  let conflictResolutionService: ConflictResolutionService;
  let conflictDetectionService: ConflictDetectionService;

  beforeAll(() => {
    // Create test database connection
    db = new Pool({
      host: process.env.DB_HOST || 'localhost',
      port: parseInt(process.env.DB_PORT || '5432'),
      database: process.env.DB_NAME || 'test_db',
      user: process.env.DB_USER || 'postgres',
      password: process.env.DB_PASSWORD || 'postgres'
    });

    // Create logger
    logger = winston.createLogger({
      level: 'error',
      transports: [new winston.transports.Console({ silent: true })]
    });

    // Initialize services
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
    // Clean up test data before each test
    await db.query('DELETE FROM conflict_audit_logs');
    await db.query('DELETE FROM conflict_resolutions');
    await db.query('DELETE FROM sync_metadata');
  });

  describe('Complete Conflict Resolution Workflow', () => {
    it('should handle complete workflow from detection to resolution', async () => {
      // Step 1: Create sync metadata
      const syncResult = await db.query(
        `INSERT INTO sync_metadata (hygraph_id, supabase_id, entity_type, sync_status)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        ['hygraph-test-1', 'supabase-test-1', EntityType.PRACTICE_AREA, 'synced']
      );
      const syncMetadataId = syncResult.rows[0].id;

      // Step 2: Detect conflict
      const hygraphData = { name: 'Corporate Law', description: 'Hygraph description' };
      const supabaseData = { name: 'Corporate Law', description: 'Supabase description' };
      const conflictFields = conflictDetectionService.detectConflicts(
        hygraphData,
        supabaseData,
        ['name', 'description']
      );

      expect(conflictFields).toEqual(['description']);

      // Step 3: Handle conflict (create resolution record)
      await conflictDetectionService.handleConflict(
        EntityType.PRACTICE_AREA,
        'hygraph-test-1',
        'supabase-test-1',
        hygraphData,
        supabaseData,
        conflictFields
      );

      // Step 4: Verify conflict was created
      const conflicts = await conflictResolutionService.listConflicts({
        status: 'pending'
      });
      expect(conflicts.total).toBe(1);
      expect(conflicts.conflicts[0].conflictFields).toEqual(['description']);

      // Step 5: Resolve conflict
      const conflictId = conflicts.conflicts[0].id;
      const resolution = await conflictResolutionService.resolveConflict({
        conflictId,
        resolutionStrategy: 'hygraph_wins',
        resolvedBy: 'test-admin@example.com',
        notes: 'Hygraph is authoritative for content'
      });

      expect(resolution.success).toBe(true);
      expect(resolution.resolvedData).toEqual(hygraphData);

      // Step 6: Verify conflict is resolved
      const resolvedConflict = await conflictResolutionService.getConflictById(conflictId);
      expect(resolvedConflict?.status).toBe('approved');
      expect(resolvedConflict?.resolvedBy).toBe('test-admin@example.com');

      // Step 7: Verify audit log
      const auditLog = await conflictResolutionService.getConflictAuditLog(conflictId);
      expect(auditLog.length).toBeGreaterThanOrEqual(2); // detected + resolved
      expect(auditLog.some(log => log.action === 'detected')).toBe(true);
      expect(auditLog.some(log => log.action === 'resolved')).toBe(true);
    });

    it('should handle auto-resolution workflow', async () => {
      // Create sync metadata
      const syncResult = await db.query(
        `INSERT INTO sync_metadata (hygraph_id, supabase_id, entity_type, sync_status)
         VALUES ($1, $2, $3, $4)
         RETURNING id`,
        ['hygraph-test-2', 'supabase-test-2', EntityType.INSIGHT, 'synced']
      );

      // Detect conflict in insight (should auto-resolve)
      const hygraphData = { title: 'Legal Update', content: 'Hygraph content' };
      const supabaseData = { title: 'Legal Update', content: 'Supabase content' };
      const conflictFields = conflictDetectionService.detectConflicts(
        hygraphData,
        supabaseData,
        ['title', 'content']
      );

      expect(conflictFields).toEqual(['content']);

      // Check if should auto-resolve
      const autoResolveDecision = conflictDetectionService.shouldAutoResolve(
        EntityType.INSIGHT,
        conflictFields
      );

      expect(autoResolveDecision.autoResolve).toBe(true);
      expect(autoResolveDecision.strategy).toBe('hygraph_wins');

      // Handle conflict
      await conflictDetectionService.handleConflict(
        EntityType.INSIGHT,
        'hygraph-test-2',
        'supabase-test-2',
        hygraphData,
        supabaseData,
        conflictFields
      );

      // Get conflict
      const conflicts = await conflictResolutionService.listConflicts({
        entityType: EntityType.INSIGHT
      });
      const conflictId = conflicts.conflicts[0].id;

      // Auto-resolve
      await conflictDetectionService.autoResolveConflict(conflictId, 'hygraph_wins');

      // Verify resolution
      const resolvedConflict = await conflictResolutionService.getConflictById(conflictId);
      expect(resolvedConflict?.status).toBe('approved');
      expect(resolvedConflict?.resolvedBy).toBe('system-auto-resolve');
    });

    it('should handle manual field-level resolution', async () => {
      // Create sync metadata
      await db.query(
        `INSERT INTO sync_metadata (hygraph_id, supabase_id, entity_type, sync_status)
         VALUES ($1, $2, $3, $4)`,
        ['hygraph-test-3', 'supabase-test-3', EntityType.PRACTICE_AREA, 'synced']
      );

      // Detect multiple field conflicts
      const hygraphData = {
        name: 'Family Law',
        description: 'Hygraph description',
        shortDescription: 'Hygraph short'
      };
      const supabaseData = {
        name: 'Family Law',
        description: 'Supabase description',
        shortDescription: 'Supabase short'
      };
      const conflictFields = conflictDetectionService.detectConflicts(
        hygraphData,
        supabaseData,
        ['name', 'description', 'shortDescription']
      );

      expect(conflictFields).toEqual(['description', 'shortDescription']);

      // Handle conflict
      await conflictDetectionService.handleConflict(
        EntityType.PRACTICE_AREA,
        'hygraph-test-3',
        'supabase-test-3',
        hygraphData,
        supabaseData,
        conflictFields
      );

      // Get conflict
      const conflicts = await conflictResolutionService.listConflicts();
      const conflictId = conflicts.conflicts[0].id;

      // Resolve with manual field selection
      const resolution = await conflictResolutionService.resolveConflict({
        conflictId,
        resolutionStrategy: 'manual',
        fieldResolutions: {
          description: 'hygraph',
          shortDescription: 'supabase'
        },
        resolvedBy: 'admin@example.com',
        notes: 'Mixed resolution based on content quality'
      });

      expect(resolution.success).toBe(true);
      expect(resolution.resolvedData).toEqual({
        description: 'Hygraph description',
        shortDescription: 'Supabase short'
      });
    });

    it('should handle conflict rejection workflow', async () => {
      // Create sync metadata
      await db.query(
        `INSERT INTO sync_metadata (hygraph_id, supabase_id, entity_type, sync_status)
         VALUES ($1, $2, $3, $4)`,
        ['hygraph-test-4', 'supabase-test-4', EntityType.TEAM_MEMBER, 'synced']
      );

      // Create conflict
      const hygraphData = { firstName: 'John', lastName: 'Doe' };
      const supabaseData = { firstName: 'Jane', lastName: 'Doe' };
      
      await conflictDetectionService.handleConflict(
        EntityType.TEAM_MEMBER,
        'hygraph-test-4',
        'supabase-test-4',
        hygraphData,
        supabaseData,
        ['firstName']
      );

      // Get conflict
      const conflicts = await conflictResolutionService.listConflicts();
      const conflictId = conflicts.conflicts[0].id;

      // Reject conflict
      await conflictResolutionService.rejectConflict(
        conflictId,
        'admin@example.com',
        'Invalid data, needs manual investigation'
      );

      // Verify rejection
      const rejectedConflict = await conflictResolutionService.getConflictById(conflictId);
      expect(rejectedConflict?.status).toBe('rejected');
      expect(rejectedConflict?.notes).toContain('Invalid data');

      // Verify audit log
      const auditLog = await conflictResolutionService.getConflictAuditLog(conflictId);
      expect(auditLog.some(log => log.action === 'rejected')).toBe(true);
    });
  });

  describe('Conflict Statistics', () => {
    it('should track conflict statistics accurately', async () => {
      // Create multiple conflicts
      for (let i = 0; i < 5; i++) {
        await db.query(
          `INSERT INTO sync_metadata (hygraph_id, supabase_id, entity_type, sync_status)
           VALUES ($1, $2, $3, $4)`,
          [`hygraph-stat-${i}`, `supabase-stat-${i}`, EntityType.PRACTICE_AREA, 'synced']
        );

        await conflictDetectionService.handleConflict(
          EntityType.PRACTICE_AREA,
          `hygraph-stat-${i}`,
          `supabase-stat-${i}`,
          { name: `Test ${i}` },
          { name: `Different ${i}` },
          ['name']
        );
      }

      // Resolve some conflicts
      const conflicts = await conflictResolutionService.listConflicts();
      await conflictResolutionService.resolveConflict({
        conflictId: conflicts.conflicts[0].id,
        resolutionStrategy: 'hygraph_wins',
        resolvedBy: 'admin@example.com'
      });

      await conflictResolutionService.rejectConflict(
        conflicts.conflicts[1].id,
        'admin@example.com',
        'Test rejection'
      );

      // Get statistics
      const stats = await conflictResolutionService.getConflictStatistics();

      expect(stats.total).toBe(5);
      expect(stats.pending).toBe(3);
      expect(stats.approved).toBe(1);
      expect(stats.rejected).toBe(1);
      expect(stats.byEntityType[EntityType.PRACTICE_AREA]).toBe(5);
    });
  });
});
