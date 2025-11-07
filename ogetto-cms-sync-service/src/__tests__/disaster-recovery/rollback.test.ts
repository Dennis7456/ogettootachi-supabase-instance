import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { HygraphClient } from '../../clients/HygraphClient';
import { SupabaseClient } from '../../clients/SupabaseClient';
import { SyncService } from '../../services/SyncService';
import { logger } from '../../utils/logger';

/**
 * Disaster recovery and rollback tests
 * Tests system recovery from failures and data corruption scenarios
 */
describe('Disaster Recovery and Rollback Tests', () => {
  let hygraphClient: HygraphClient;
  let supabaseClient: SupabaseClient;
  let syncService: SyncService;
  const testIds: string[] = [];

  beforeAll(async () => {
    hygraphClient = new HygraphClient();
    supabaseClient = new SupabaseClient();
    syncService = new SyncService(hygraphClient, supabaseClient);

    logger.info('Disaster recovery test suite initialized');
  });

  afterAll(async () => {
    // Cleanup
    for (const id of testIds) {
      try {
        await hygraphClient.deletePracticeArea(id);
      } catch (error) {
        logger.error('Cleanup failed', { id, error });
      }
    }

    logger.info('Disaster recovery test suite cleanup completed');
  });

  describe('Service Failure Recovery', () => {
    it('should recover from Hygraph API failure', async () => {
      // Create practice area
      const practiceAreaData = {
        name: 'Failure Recovery Test',
        slug: `failure-test-${Date.now()}`,
      };

      const hygraphResult = await hygraphClient.createPracticeArea(practiceAreaData);
      testIds.push(hygraphResult.id);

      // Simulate API failure by using invalid token temporarily
      const originalToken = hygraphClient.getToken();
      hygraphClient.setToken('invalid-token');

      // Attempt sync - should fail
      let syncFailed = false;
      try {
        await syncService.syncPracticeArea(hygraphResult.id);
      } catch (error) {
        syncFailed = true;
      }

      expect(syncFailed).toBe(true);

      // Restore valid token
      hygraphClient.setToken(originalToken);

      // Retry sync - should succeed
      const retryResult = await syncService.syncPracticeArea(hygraphResult.id);
      expect(retryResult.success).toBe(true);

      // Verify data integrity
      const { data: supabaseData } = await supabaseClient
        .from('practice_areas')
        .select('*')
        .eq('hygraph_id', hygraphResult.id)
        .single();

      expect(supabaseData?.name).toBe(practiceAreaData.name);
    }, 30000);

    it('should recover from database connection failure', async () => {
      // Create practice area in Hygraph
      const practiceAreaData = {
        name: 'DB Failure Test',
        slug: `db-failure-${Date.now()}`,
      };

      const hygraphResult = await hygraphClient.createPracticeArea(practiceAreaData);
      testIds.push(hygraphResult.id);

      // Simulate database failure by using invalid connection
      const originalClient = syncService.getSupabaseClient();
      const invalidClient = new SupabaseClient('invalid-url', 'invalid-key');
      syncService.setSupabaseClient(invalidClient);

      // Attempt sync - should fail
      let syncFailed = false;
      try {
        await syncService.syncPracticeArea(hygraphResult.id);
      } catch (error) {
        syncFailed = true;
      }

      expect(syncFailed).toBe(true);

      // Restore valid client
      syncService.setSupabaseClient(originalClient);

      // Retry sync - should succeed
      const retryResult = await syncService.syncPracticeArea(hygraphResult.id);
      expect(retryResult.success).toBe(true);
    }, 30000);
  });

  describe('Data Corruption Recovery', () => {
    it('should detect and recover from corrupted sync metadata', async () => {
      // Create and sync practice area
      const practiceAreaData = {
        name: 'Corruption Test',
        slug: `corruption-test-${Date.now()}`,
      };

      const hygraphResult = await hygraphClient.createPracticeArea(practiceAreaData);
      testIds.push(hygraphResult.id);

      await syncService.syncPracticeArea(hygraphResult.id);

      // Corrupt sync metadata
      await supabaseClient
        .from('sync_metadata')
        .update({
          sync_status: 'corrupted',
          conflict_data: { corrupted: true },
        })
        .eq('hygraph_id', hygraphResult.id);

      // Attempt to sync again - should detect corruption
      const syncResult = await syncService.syncPracticeArea(hygraphResult.id);

      // Should rebuild metadata
      const { data: metadata } = await supabaseClient
        .from('sync_metadata')
        .select('*')
        .eq('hygraph_id', hygraphResult.id)
        .single();

      expect(metadata?.sync_status).not.toBe('corrupted');
      expect(syncResult.recovered).toBe(true);
    }, 30000);

    it('should recover from missing sync metadata', async () => {
      // Create practice area in both systems
      const practiceAreaData = {
        name: 'Missing Metadata Test',
        slug: `missing-metadata-${Date.now()}`,
      };

      const hygraphResult = await hygraphClient.createPracticeArea(practiceAreaData);
      testIds.push(hygraphResult.id);

      await syncService.syncPracticeArea(hygraphResult.id);

      // Delete sync metadata
      await supabaseClient
        .from('sync_metadata')
        .delete()
        .eq('hygraph_id', hygraphResult.id);

      // Sync again - should recreate metadata
      await syncService.syncPracticeArea(hygraphResult.id);

      // Verify metadata recreated
      const { data: metadata } = await supabaseClient
        .from('sync_metadata')
        .select('*')
        .eq('hygraph_id', hygraphResult.id)
        .single();

      expect(metadata).toBeDefined();
      expect(metadata?.sync_status).toBe('synced');
    }, 30000);
  });

  describe('Rollback Procedures', () => {
    it('should rollback failed sync operation', async () => {
      // Create practice area
      const practiceAreaData = {
        name: 'Rollback Test',
        slug: `rollback-test-${Date.now()}`,
      };

      const hygraphResult = await hygraphClient.createPracticeArea(practiceAreaData);
      testIds.push(hygraphResult.id);

      // Perform initial sync
      await syncService.syncPracticeArea(hygraphResult.id);

      // Get initial state
      const { data: initialState } = await supabaseClient
        .from('practice_areas')
        .select('*')
        .eq('hygraph_id', hygraphResult.id)
        .single();

      // Update in Hygraph
      await hygraphClient.updatePracticeArea(hygraphResult.id, {
        name: 'Updated Name',
      });

      // Simulate sync failure during update
      const originalClient = syncService.getSupabaseClient();
      const invalidClient = new SupabaseClient('invalid-url', 'invalid-key');
      syncService.setSupabaseClient(invalidClient);

      let syncFailed = false;
      try {
        await syncService.syncPracticeArea(hygraphResult.id);
      } catch (error) {
        syncFailed = true;
      }

      expect(syncFailed).toBe(true);

      // Restore client and rollback
      syncService.setSupabaseClient(originalClient);
      await syncService.rollbackSync(hygraphResult.id);

      // Verify rollback to initial state
      const { data: rolledBackState } = await supabaseClient
        .from('practice_areas')
        .select('*')
        .eq('hygraph_id', hygraphResult.id)
        .single();

      expect(rolledBackState?.name).toBe(initialState?.name);
    }, 30000);

    it('should rollback batch operation on partial failure', async () => {
      const batchSize = 10;
      const practiceAreas: string[] = [];

      // Create batch of practice areas
      for (let i = 0; i < batchSize; i++) {
        const result = await hygraphClient.createPracticeArea({
          name: `Batch Rollback ${i}`,
          slug: `batch-rollback-${Date.now()}-${i}`,
        });
        practiceAreas.push(result.id);
        testIds.push(result.id);
      }

      // Sync first half successfully
      for (let i = 0; i < batchSize / 2; i++) {
        await syncService.syncPracticeArea(practiceAreas[i]);
      }

      // Simulate failure for second half
      const originalClient = syncService.getSupabaseClient();
      const invalidClient = new SupabaseClient('invalid-url', 'invalid-key');
      syncService.setSupabaseClient(invalidClient);

      let batchFailed = false;
      try {
        for (let i = batchSize / 2; i < batchSize; i++) {
          await syncService.syncPracticeArea(practiceAreas[i]);
        }
      } catch (error) {
        batchFailed = true;
      }

      expect(batchFailed).toBe(true);

      // Restore client and rollback entire batch
      syncService.setSupabaseClient(originalClient);
      await syncService.rollbackBatch(practiceAreas);

      // Verify all items rolled back
      for (const id of practiceAreas) {
        const { data } = await supabaseClient
          .from('practice_areas')
          .select('*')
          .eq('hygraph_id', id);

        expect(data).toHaveLength(0); // Should be deleted
      }
    }, 60000);
  });

  describe('Data Consistency Validation', () => {
    it('should validate data consistency across systems', async () => {
      // Create practice area
      const practiceAreaData = {
        name: 'Consistency Test',
        slug: `consistency-test-${Date.now()}`,
        description: 'Test description',
      };

      const hygraphResult = await hygraphClient.createPracticeArea(practiceAreaData);
      testIds.push(hygraphResult.id);

      await syncService.syncPracticeArea(hygraphResult.id);

      // Run consistency check
      const consistencyReport = await syncService.validateDataIntegrity(hygraphResult.id);

      expect(consistencyReport.consistent).toBe(true);
      expect(consistencyReport.discrepancies).toHaveLength(0);
    }, 30000);

    it('should detect and report data inconsistencies', async () => {
      // Create practice area
      const practiceAreaData = {
        name: 'Inconsistency Test',
        slug: `inconsistency-test-${Date.now()}`,
      };

      const hygraphResult = await hygraphClient.createPracticeArea(practiceAreaData);
      testIds.push(hygraphResult.id);

      await syncService.syncPracticeArea(hygraphResult.id);

      // Manually create inconsistency
      const { data: supabaseData } = await supabaseClient
        .from('practice_areas')
        .select('id')
        .eq('hygraph_id', hygraphResult.id)
        .single();

      await supabaseClient
        .from('practice_areas')
        .update({ name: 'Different Name' })
        .eq('id', supabaseData?.id);

      // Run consistency check
      const consistencyReport = await syncService.validateDataIntegrity(hygraphResult.id);

      expect(consistencyReport.consistent).toBe(false);
      expect(consistencyReport.discrepancies).toContain('name');
    }, 30000);
  });

  describe('Queue Recovery', () => {
    it('should recover stalled queue jobs', async () => {
      // Create practice areas
      const practiceAreas: string[] = [];
      for (let i = 0; i < 5; i++) {
        const result = await hygraphClient.createPracticeArea({
          name: `Queue Recovery ${i}`,
          slug: `queue-recovery-${Date.now()}-${i}`,
        });
        practiceAreas.push(result.id);
        testIds.push(result.id);
      }

      // Queue sync operations
      for (const id of practiceAreas) {
        await syncService.queueSync('practice_area', id);
      }

      // Simulate queue stall
      await syncService.pauseQueue();

      // Wait a bit
      await new Promise(resolve => setTimeout(resolve, 2000));

      // Resume queue
      await syncService.resumeQueue();

      // Wait for processing
      let processed = false;
      let attempts = 0;

      while (!processed && attempts < 30) {
        const queueStatus = await syncService.getQueueStatus();
        if (queueStatus.waiting === 0 && queueStatus.active === 0) {
          processed = true;
        } else {
          await new Promise(resolve => setTimeout(resolve, 1000));
          attempts++;
        }
      }

      expect(processed).toBe(true);

      // Verify all items synced
      for (const id of practiceAreas) {
        const { data } = await supabaseClient
          .from('practice_areas')
          .select('*')
          .eq('hygraph_id', id)
          .single();

        expect(data).toBeDefined();
      }
    }, 60000);
  });

  describe('Backup and Restore', () => {
    it('should create and restore from backup', async () => {
      // Create practice area
      const practiceAreaData = {
        name: 'Backup Test',
        slug: `backup-test-${Date.now()}`,
        description: 'Original description',
      };

      const hygraphResult = await hygraphClient.createPracticeArea(practiceAreaData);
      testIds.push(hygraphResult.id);

      await syncService.syncPracticeArea(hygraphResult.id);

      // Create backup
      const backup = await syncService.createBackup(hygraphResult.id);
      expect(backup).toBeDefined();

      // Modify data
      await hygraphClient.updatePracticeArea(hygraphResult.id, {
        description: 'Modified description',
      });

      await syncService.syncPracticeArea(hygraphResult.id);

      // Restore from backup
      await syncService.restoreFromBackup(backup);

      // Verify restoration
      const { data: restoredData } = await supabaseClient
        .from('practice_areas')
        .select('*')
        .eq('hygraph_id', hygraphResult.id)
        .single();

      expect(restoredData?.description).toBe('Original description');
    }, 30000);
  });
});
