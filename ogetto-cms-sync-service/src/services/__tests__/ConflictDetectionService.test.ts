import { describe, it, expect, beforeEach, vi } from 'vitest';
import { Pool } from 'pg';
import { Logger } from 'winston';
import { ConflictDetectionService } from '../ConflictDetectionService';
import { ConflictResolutionService } from '../ConflictResolutionService';
import { EntityType } from '../../types';

describe('ConflictDetectionService', () => {
  let service: ConflictDetectionService;
  let mockDb: Pool;
  let mockLogger: Logger;
  let mockConflictResolutionService: ConflictResolutionService;

  beforeEach(() => {
    mockDb = {
      query: vi.fn()
    } as any;

    mockLogger = {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn()
    } as any;

    mockConflictResolutionService = {
      createConflictResolution: vi.fn()
    } as any;

    service = new ConflictDetectionService(
      mockDb,
      mockLogger,
      mockConflictResolutionService
    );
  });

  describe('detectConflicts', () => {
    it('should detect no conflicts when values are identical', () => {
      const hygraphData = { name: 'Test', email: 'test@example.com' };
      const supabaseData = { name: 'Test', email: 'test@example.com' };
      const fieldsToCompare = ['name', 'email'];

      const conflicts = service.detectConflicts(hygraphData, supabaseData, fieldsToCompare);

      expect(conflicts).toEqual([]);
    });

    it('should detect conflicts when string values differ', () => {
      const hygraphData = { name: 'Test A', email: 'test@example.com' };
      const supabaseData = { name: 'Test B', email: 'test@example.com' };
      const fieldsToCompare = ['name', 'email'];

      const conflicts = service.detectConflicts(hygraphData, supabaseData, fieldsToCompare);

      expect(conflicts).toEqual(['name']);
    });

    it('should detect conflicts when both fields differ', () => {
      const hygraphData = { name: 'Test A', email: 'a@example.com' };
      const supabaseData = { name: 'Test B', email: 'b@example.com' };
      const fieldsToCompare = ['name', 'email'];

      const conflicts = service.detectConflicts(hygraphData, supabaseData, fieldsToCompare);

      expect(conflicts).toEqual(['name', 'email']);
    });

    it('should handle null values correctly', () => {
      const hygraphData = { name: 'Test', description: null };
      const supabaseData = { name: 'Test', description: null };
      const fieldsToCompare = ['name', 'description'];

      const conflicts = service.detectConflicts(hygraphData, supabaseData, fieldsToCompare);

      expect(conflicts).toEqual([]);
    });

    it('should detect conflict when one value is null', () => {
      const hygraphData = { name: 'Test', description: 'Some text' };
      const supabaseData = { name: 'Test', description: null };
      const fieldsToCompare = ['name', 'description'];

      const conflicts = service.detectConflicts(hygraphData, supabaseData, fieldsToCompare);

      expect(conflicts).toEqual(['description']);
    });

    it('should handle array values', () => {
      const hygraphData = { tags: ['tag1', 'tag2'] };
      const supabaseData = { tags: ['tag1', 'tag2'] };
      const fieldsToCompare = ['tags'];

      const conflicts = service.detectConflicts(hygraphData, supabaseData, fieldsToCompare);

      expect(conflicts).toEqual([]);
    });

    it('should detect conflicts in array values', () => {
      const hygraphData = { tags: ['tag1', 'tag2'] };
      const supabaseData = { tags: ['tag1', 'tag3'] };
      const fieldsToCompare = ['tags'];

      const conflicts = service.detectConflicts(hygraphData, supabaseData, fieldsToCompare);

      expect(conflicts).toEqual(['tags']);
    });

    it('should handle object values', () => {
      const hygraphData = { metadata: { key: 'value' } };
      const supabaseData = { metadata: { key: 'value' } };
      const fieldsToCompare = ['metadata'];

      const conflicts = service.detectConflicts(hygraphData, supabaseData, fieldsToCompare);

      expect(conflicts).toEqual([]);
    });

    it('should detect conflicts in object values', () => {
      const hygraphData = { metadata: { key: 'value1' } };
      const supabaseData = { metadata: { key: 'value2' } };
      const fieldsToCompare = ['metadata'];

      const conflicts = service.detectConflicts(hygraphData, supabaseData, fieldsToCompare);

      expect(conflicts).toEqual(['metadata']);
    });
  });

  describe('shouldAutoResolve', () => {
    it('should auto-resolve practice area content conflicts with hygraph_wins', () => {
      const result = service.shouldAutoResolve(
        EntityType.PRACTICE_AREA,
        ['name', 'description']
      );

      expect(result.autoResolve).toBe(true);
      expect(result.strategy).toBe('hygraph_wins');
    });

    it('should not auto-resolve practice area conflicts with non-content fields', () => {
      const result = service.shouldAutoResolve(
        EntityType.PRACTICE_AREA,
        ['name', 'active']
      );

      expect(result.autoResolve).toBe(false);
    });

    it('should auto-resolve team member email conflicts with supabase_wins', () => {
      const result = service.shouldAutoResolve(
        EntityType.TEAM_MEMBER,
        ['email']
      );

      expect(result.autoResolve).toBe(true);
      expect(result.strategy).toBe('supabase_wins');
    });

    it('should not auto-resolve team member conflicts with multiple fields', () => {
      const result = service.shouldAutoResolve(
        EntityType.TEAM_MEMBER,
        ['email', 'firstName']
      );

      expect(result.autoResolve).toBe(false);
    });

    it('should auto-resolve insight conflicts with hygraph_wins', () => {
      const result = service.shouldAutoResolve(
        EntityType.INSIGHT,
        ['title', 'content']
      );

      expect(result.autoResolve).toBe(true);
      expect(result.strategy).toBe('hygraph_wins');
    });

    it('should auto-resolve resource conflicts with hygraph_wins', () => {
      const result = service.shouldAutoResolve(
        EntityType.RESOURCE,
        ['title', 'description']
      );

      expect(result.autoResolve).toBe(true);
      expect(result.strategy).toBe('hygraph_wins');
    });

    it('should not auto-resolve job posting conflicts', () => {
      const result = service.shouldAutoResolve(
        EntityType.JOB_POSTING,
        ['title']
      );

      expect(result.autoResolve).toBe(false);
    });
  });

  describe('handleConflict', () => {
    it('should create conflict resolution record and update sync metadata', async () => {
      const mockSyncMetadataId = 'sync-123';
      const mockConflictId = 'conflict-456';

      (mockDb.query as any).mockResolvedValueOnce({
        rows: [{ id: mockSyncMetadataId }]
      });

      (mockConflictResolutionService.createConflictResolution as any).mockResolvedValueOnce({
        id: mockConflictId
      });

      (mockDb.query as any).mockResolvedValueOnce({ rows: [] });

      await service.handleConflict(
        EntityType.PRACTICE_AREA,
        'hygraph-123',
        'supabase-456',
        { name: 'Test A' },
        { name: 'Test B' },
        ['name']
      );

      expect(mockDb.query).toHaveBeenCalledTimes(2);
      expect(mockConflictResolutionService.createConflictResolution).toHaveBeenCalled();
      expect(mockLogger.info).toHaveBeenCalledWith(
        'Conflict detected and logged',
        expect.any(Object)
      );
    });

    it('should log warning when sync metadata not found', async () => {
      (mockDb.query as any).mockResolvedValueOnce({ rows: [] });

      await service.handleConflict(
        EntityType.PRACTICE_AREA,
        'hygraph-123',
        'supabase-456',
        { name: 'Test A' },
        { name: 'Test B' },
        ['name']
      );

      expect(mockLogger.warn).toHaveBeenCalledWith(
        'Sync metadata not found for conflict',
        expect.any(Object)
      );
    });
  });

  describe('autoResolveConflict', () => {
    it('should call resolveConflict with correct parameters', async () => {
      const mockResolveConflict = vi.fn().mockResolvedValue({
        success: true
      });
      mockConflictResolutionService.resolveConflict = mockResolveConflict;

      await service.autoResolveConflict('conflict-123', 'hygraph_wins');

      expect(mockResolveConflict).toHaveBeenCalledWith({
        conflictId: 'conflict-123',
        resolutionStrategy: 'hygraph_wins',
        resolvedBy: 'system-auto-resolve',
        notes: 'Auto-resolved using hygraph_wins strategy'
      });

      expect(mockLogger.info).toHaveBeenCalledWith(
        'Conflict auto-resolved',
        expect.any(Object)
      );
    });
  });
});
