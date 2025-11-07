import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Pool } from 'pg';
import { Logger } from 'winston';
import { ConflictResolutionService } from '../ConflictResolutionService';
import { EntityType, SyncStatus } from '../../types';

describe('ConflictResolutionService', () => {
  let service: ConflictResolutionService;
  let mockDb: Pool;
  let mockLogger: Logger;
  let mockClient: any;

  beforeEach(() => {
    mockClient = {
      query: vi.fn(),
      release: vi.fn()
    };

    mockDb = {
      query: vi.fn(),
      connect: vi.fn().mockResolvedValue(mockClient)
    } as any;

    mockLogger = {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn()
    } as any;

    service = new ConflictResolutionService(mockDb, mockLogger);
  });

  describe('createConflictResolution', () => {
    it('should create conflict resolution record with audit log', async () => {
      const conflictData = {
        entityType: EntityType.PRACTICE_AREA,
        hygraphId: 'hygraph-123',
        supabaseId: 'supabase-456',
        hygraphData: { name: 'Test A' },
        supabaseData: { name: 'Test B' },
        conflictFields: ['name'],
        detectedAt: new Date()
      };

      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({
          rows: [{
            id: 'conflict-123',
            sync_metadata_id: 'sync-456',
            entity_type: EntityType.PRACTICE_AREA,
            hygraph_id: 'hygraph-123',
            supabase_id: 'supabase-456',
            conflict_fields: ['name'],
            hygraph_values: { name: 'Test A' },
            supabase_values: { name: 'Test B' },
            resolution_strategy: 'manual',
            status: 'pending',
            created_at: new Date(),
            updated_at: new Date()
          }]
        })
        .mockResolvedValueOnce({}) // audit log
        .mockResolvedValueOnce({}); // COMMIT

      const result = await service.createConflictResolution(conflictData, 'sync-456');

      expect(result.id).toBe('conflict-123');
      expect(result.status).toBe('pending');
      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
      expect(mockLogger.info).toHaveBeenCalled();
    });

    it('should rollback on error', async () => {
      const conflictData = {
        entityType: EntityType.PRACTICE_AREA,
        hygraphId: 'hygraph-123',
        supabaseId: 'supabase-456',
        hygraphData: { name: 'Test A' },
        supabaseData: { name: 'Test B' },
        conflictFields: ['name'],
        detectedAt: new Date()
      };

      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockRejectedValueOnce(new Error('Database error'));

      await expect(
        service.createConflictResolution(conflictData, 'sync-456')
      ).rejects.toThrow();

      expect(mockClient.query).toHaveBeenCalledWith('ROLLBACK');
    });
  });

  describe('listConflicts', () => {
    it('should return paginated conflicts', async () => {
      (mockDb.query as any)
        .mockResolvedValueOnce({ rows: [{ count: '10' }] })
        .mockResolvedValueOnce({
          rows: [
            {
              id: 'conflict-1',
              sync_metadata_id: 'sync-1',
              entity_type: EntityType.PRACTICE_AREA,
              hygraph_id: 'hygraph-1',
              supabase_id: 'supabase-1',
              conflict_fields: ['name'],
              hygraph_values: { name: 'A' },
              supabase_values: { name: 'B' },
              resolution_strategy: 'manual',
              status: 'pending',
              created_at: new Date(),
              updated_at: new Date()
            }
          ]
        });

      const result = await service.listConflicts({ limit: 10, offset: 0 });

      expect(result.total).toBe(10);
      expect(result.conflicts).toHaveLength(1);
      expect(result.conflicts[0].id).toBe('conflict-1');
    });

    it('should filter by status', async () => {
      (mockDb.query as any)
        .mockResolvedValueOnce({ rows: [{ count: '5' }] })
        .mockResolvedValueOnce({ rows: [] });

      await service.listConflicts({ status: 'pending' });

      expect(mockDb.query).toHaveBeenCalled();
    });

    it('should filter by entity type', async () => {
      (mockDb.query as any)
        .mockResolvedValueOnce({ rows: [{ count: '3' }] })
        .mockResolvedValueOnce({ rows: [] });

      await service.listConflicts({ entityType: EntityType.TEAM_MEMBER });

      expect(mockDb.query).toHaveBeenCalled();
    });
  });

  describe('getConflictById', () => {
    it('should return conflict when found', async () => {
      (mockDb.query as any).mockResolvedValueOnce({
        rows: [{
          id: 'conflict-123',
          sync_metadata_id: 'sync-456',
          entity_type: EntityType.PRACTICE_AREA,
          hygraph_id: 'hygraph-123',
          supabase_id: 'supabase-456',
          conflict_fields: ['name'],
          hygraph_values: { name: 'A' },
          supabase_values: { name: 'B' },
          resolution_strategy: 'manual',
          status: 'pending',
          created_at: new Date(),
          updated_at: new Date()
        }]
      });

      const result = await service.getConflictById('conflict-123');

      expect(result).not.toBeNull();
      expect(result?.id).toBe('conflict-123');
    });

    it('should return null when not found', async () => {
      (mockDb.query as any).mockResolvedValueOnce({ rows: [] });

      const result = await service.getConflictById('nonexistent');

      expect(result).toBeNull();
    });
  });

  describe('resolveConflict', () => {
    it('should resolve conflict with hygraph_wins strategy', async () => {
      const mockConflict = {
        id: 'conflict-123',
        syncMetadataId: 'sync-456',
        entityType: EntityType.PRACTICE_AREA,
        hygraphId: 'hygraph-123',
        supabaseId: 'supabase-456',
        conflictFields: ['name', 'description'],
        hygraphValues: { name: 'Hygraph Name', description: 'Hygraph Desc' },
        supabaseValues: { name: 'Supabase Name', description: 'Supabase Desc' },
        resolutionStrategy: 'manual' as const,
        status: 'pending' as const,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      (mockDb.query as any).mockResolvedValueOnce({
        rows: [mockConflict]
      });

      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({
          rows: [{
            ...mockConflict,
            status: 'approved',
            resolution_strategy: 'hygraph_wins'
          }]
        })
        .mockResolvedValueOnce({}) // audit log
        .mockResolvedValueOnce({}) // update sync_metadata
        .mockResolvedValueOnce({}); // COMMIT

      const result = await service.resolveConflict({
        conflictId: 'conflict-123',
        resolutionStrategy: 'hygraph_wins',
        resolvedBy: 'admin@example.com'
      });

      expect(result.success).toBe(true);
      expect(result.resolvedData).toEqual(mockConflict.hygraphValues);
    });

    it('should resolve conflict with supabase_wins strategy', async () => {
      const mockConflict = {
        id: 'conflict-123',
        syncMetadataId: 'sync-456',
        entityType: EntityType.TEAM_MEMBER,
        hygraphId: 'hygraph-123',
        supabaseId: 'supabase-456',
        conflictFields: ['email'],
        hygraphValues: { email: 'old@example.com' },
        supabaseValues: { email: 'new@example.com' },
        resolutionStrategy: 'manual' as const,
        status: 'pending' as const,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      (mockDb.query as any).mockResolvedValueOnce({
        rows: [mockConflict]
      });

      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({
          rows: [{
            ...mockConflict,
            status: 'approved',
            resolution_strategy: 'supabase_wins'
          }]
        })
        .mockResolvedValueOnce({}) // audit log
        .mockResolvedValueOnce({}) // update sync_metadata
        .mockResolvedValueOnce({}); // COMMIT

      const result = await service.resolveConflict({
        conflictId: 'conflict-123',
        resolutionStrategy: 'supabase_wins',
        resolvedBy: 'admin@example.com'
      });

      expect(result.success).toBe(true);
      expect(result.resolvedData).toEqual(mockConflict.supabaseValues);
    });

    it('should resolve conflict with manual strategy', async () => {
      const mockConflict = {
        id: 'conflict-123',
        syncMetadataId: 'sync-456',
        entityType: EntityType.PRACTICE_AREA,
        hygraphId: 'hygraph-123',
        supabaseId: 'supabase-456',
        conflictFields: ['name', 'description'],
        hygraphValues: { name: 'Hygraph Name', description: 'Hygraph Desc' },
        supabaseValues: { name: 'Supabase Name', description: 'Supabase Desc' },
        resolutionStrategy: 'manual' as const,
        status: 'pending' as const,
        createdAt: new Date(),
        updatedAt: new Date()
      };

      (mockDb.query as any).mockResolvedValueOnce({
        rows: [mockConflict]
      });

      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({
          rows: [{
            ...mockConflict,
            status: 'approved',
            resolution_strategy: 'manual'
          }]
        })
        .mockResolvedValueOnce({}) // audit log
        .mockResolvedValueOnce({}) // update sync_metadata
        .mockResolvedValueOnce({}); // COMMIT

      const result = await service.resolveConflict({
        conflictId: 'conflict-123',
        resolutionStrategy: 'manual',
        fieldResolutions: {
          name: 'hygraph',
          description: 'supabase'
        },
        resolvedBy: 'admin@example.com'
      });

      expect(result.success).toBe(true);
      expect(result.resolvedData).toEqual({
        name: 'Hygraph Name',
        description: 'Supabase Desc'
      });
    });

    it('should return error when conflict not found', async () => {
      (mockDb.query as any).mockResolvedValueOnce({ rows: [] });

      const result = await service.resolveConflict({
        conflictId: 'nonexistent',
        resolutionStrategy: 'hygraph_wins',
        resolvedBy: 'admin@example.com'
      });

      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('rejectConflict', () => {
    it('should reject conflict and create audit log', async () => {
      mockClient.query
        .mockResolvedValueOnce({}) // BEGIN
        .mockResolvedValueOnce({
          rows: [{
            id: 'conflict-123',
            status: 'rejected'
          }]
        })
        .mockResolvedValueOnce({}) // audit log
        .mockResolvedValueOnce({}); // COMMIT

      await service.rejectConflict(
        'conflict-123',
        'admin@example.com',
        'Not applicable'
      );

      expect(mockClient.query).toHaveBeenCalledWith('BEGIN');
      expect(mockClient.query).toHaveBeenCalledWith('COMMIT');
      expect(mockLogger.info).toHaveBeenCalled();
    });
  });

  describe('getConflictAuditLog', () => {
    it('should return audit log entries', async () => {
      (mockDb.query as any).mockResolvedValueOnce({
        rows: [
          {
            id: 'log-1',
            conflict_resolution_id: 'conflict-123',
            action: 'detected',
            performed_by: 'system',
            previous_state: null,
            new_state: { status: 'pending' },
            notes: null,
            ip_address: null,
            user_agent: null,
            created_at: new Date()
          },
          {
            id: 'log-2',
            conflict_resolution_id: 'conflict-123',
            action: 'resolved',
            performed_by: 'admin@example.com',
            previous_state: { status: 'pending' },
            new_state: { status: 'approved' },
            notes: 'Resolved manually',
            ip_address: '192.168.1.1',
            user_agent: 'Mozilla/5.0',
            created_at: new Date()
          }
        ]
      });

      const result = await service.getConflictAuditLog('conflict-123');

      expect(result).toHaveLength(2);
      expect(result[0].action).toBe('detected');
      expect(result[1].action).toBe('resolved');
    });
  });

  describe('getConflictStatistics', () => {
    it('should return conflict statistics', async () => {
      (mockDb.query as any)
        .mockResolvedValueOnce({
          rows: [{
            total: '100',
            pending: '20',
            approved: '60',
            rejected: '15',
            auto_resolved: '5'
          }]
        })
        .mockResolvedValueOnce({
          rows: [
            { entity_type: EntityType.PRACTICE_AREA, count: '30' },
            { entity_type: EntityType.TEAM_MEMBER, count: '25' },
            { entity_type: EntityType.INSIGHT, count: '45' }
          ]
        });

      const result = await service.getConflictStatistics();

      expect(result.total).toBe(100);
      expect(result.pending).toBe(20);
      expect(result.approved).toBe(60);
      expect(result.rejected).toBe(15);
      expect(result.autoResolved).toBe(5);
      expect(result.byEntityType[EntityType.PRACTICE_AREA]).toBe(30);
      expect(result.byEntityType[EntityType.TEAM_MEMBER]).toBe(25);
      expect(result.byEntityType[EntityType.INSIGHT]).toBe(45);
    });
  });
});
