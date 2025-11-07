import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { HygraphClient } from '../../clients/HygraphClient';
import { SupabaseClient } from '../../clients/SupabaseClient';
import { SyncService } from '../../services/SyncService';
import { logger } from '../../utils/logger';

/**
 * Performance tests for high-volume scenarios
 * Tests system behavior under load and stress conditions
 */
describe('High Volume Performance Tests', () => {
  let hygraphClient: HygraphClient;
  let supabaseClient: SupabaseClient;
  let syncService: SyncService;
  const testIds: string[] = [];

  beforeAll(async () => {
    hygraphClient = new HygraphClient();
    supabaseClient = new SupabaseClient();
    syncService = new SyncService(hygraphClient, supabaseClient);

    logger.info('Performance test suite initialized');
  });

  afterAll(async () => {
    // Cleanup test data
    for (const id of testIds) {
      try {
        await hygraphClient.deletePracticeArea(id);
      } catch (error) {
        logger.error('Cleanup failed', { id, error });
      }
    }

    logger.info('Performance test suite cleanup completed');
  });

  describe('Bulk Sync Operations', () => {
    it('should sync 100 practice areas within acceptable time', async () => {
      const count = 100;
      const startTime = Date.now();
      const createdIds: string[] = [];

      // Create practice areas in Hygraph
      const createPromises = Array.from({ length: count }, async (_, i) => {
        const data = {
          name: `Perf Test ${i}`,
          slug: `perf-test-${Date.now()}-${i}`,
          description: `Performance test practice area ${i}`,
        };

        const result = await hygraphClient.createPracticeArea(data);
        createdIds.push(result.id);
        return result;
      });

      await Promise.all(createPromises);
      testIds.push(...createdIds);

      const createTime = Date.now() - startTime;
      logger.info(`Created ${count} practice areas in ${createTime}ms`);

      // Sync all practice areas
      const syncStartTime = Date.now();
      const syncPromises = createdIds.map(id => syncService.syncPracticeArea(id));
      const syncResults = await Promise.allSettled(syncPromises);

      const syncTime = Date.now() - syncStartTime;
      const successCount = syncResults.filter(r => r.status === 'fulfilled').length;
      const failureCount = syncResults.filter(r => r.status === 'rejected').length;

      logger.info('Bulk sync completed', {
        count,
        syncTime,
        successCount,
        failureCount,
        avgTimePerSync: syncTime / count,
      });

      // Assertions
      expect(successCount).toBeGreaterThan(count * 0.95); // 95% success rate
      expect(syncTime).toBeLessThan(60000); // Complete within 60 seconds
      expect(syncTime / count).toBeLessThan(600); // Average < 600ms per sync
    }, 120000);

    it('should handle concurrent sync requests without data corruption', async () => {
      const concurrentRequests = 50;
      const practiceAreaData = {
        name: 'Concurrent Test',
        slug: `concurrent-test-${Date.now()}`,
      };

      const hygraphResult = await hygraphClient.createPracticeArea(practiceAreaData);
      testIds.push(hygraphResult.id);

      // Trigger multiple concurrent syncs of the same entity
      const syncPromises = Array.from({ length: concurrentRequests }, () =>
        syncService.syncPracticeArea(hygraphResult.id)
      );

      const results = await Promise.allSettled(syncPromises);
      const successCount = results.filter(r => r.status === 'fulfilled').length;

      // Verify no duplicate records created
      const { data: supabaseRecords } = await supabaseClient
        .from('practice_areas')
        .select('*')
        .eq('hygraph_id', hygraphResult.id);

      expect(supabaseRecords).toHaveLength(1); // Only one record
      expect(successCount).toBeGreaterThan(0); // At least some succeeded
    }, 60000);
  });

  describe('Queue Performance', () => {
    it('should process queue backlog efficiently', async () => {
      const queueSize = 200;
      const practiceAreas: string[] = [];

      // Create practice areas
      for (let i = 0; i < queueSize; i++) {
        const result = await hygraphClient.createPracticeArea({
          name: `Queue Test ${i}`,
          slug: `queue-test-${Date.now()}-${i}`,
        });
        practiceAreas.push(result.id);
        testIds.push(result.id);
      }

      // Queue all sync operations
      const startTime = Date.now();
      const queuePromises = practiceAreas.map(id =>
        syncService.queueSync('practice_area', id)
      );

      await Promise.all(queuePromises);

      // Wait for queue to process
      let processed = false;
      let attempts = 0;
      const maxAttempts = 60; // 60 seconds

      while (!processed && attempts < maxAttempts) {
        const queueStatus = await syncService.getQueueStatus();
        if (queueStatus.waiting === 0 && queueStatus.active === 0) {
          processed = true;
        } else {
          await new Promise(resolve => setTimeout(resolve, 1000));
          attempts++;
        }
      }

      const processingTime = Date.now() - startTime;

      logger.info('Queue processing completed', {
        queueSize,
        processingTime,
        avgTimePerItem: processingTime / queueSize,
      });

      expect(processed).toBe(true);
      expect(processingTime).toBeLessThan(120000); // Complete within 2 minutes
    }, 180000);
  });

  describe('Memory and Resource Usage', () => {
    it('should maintain stable memory usage during bulk operations', async () => {
      const iterations = 10;
      const itemsPerIteration = 50;
      const memorySnapshots: number[] = [];

      for (let i = 0; i < iterations; i++) {
        // Record memory before
        const memBefore = process.memoryUsage().heapUsed / 1024 / 1024;

        // Create and sync items
        const items: string[] = [];
        for (let j = 0; j < itemsPerIteration; j++) {
          const result = await hygraphClient.createPracticeArea({
            name: `Memory Test ${i}-${j}`,
            slug: `memory-test-${Date.now()}-${i}-${j}`,
          });
          items.push(result.id);
          testIds.push(result.id);
        }

        await Promise.all(items.map(id => syncService.syncPracticeArea(id)));

        // Record memory after
        const memAfter = process.memoryUsage().heapUsed / 1024 / 1024;
        memorySnapshots.push(memAfter - memBefore);

        // Force garbage collection if available
        if (global.gc) {
          global.gc();
        }

        logger.info(`Iteration ${i + 1} memory delta: ${(memAfter - memBefore).toFixed(2)}MB`);
      }

      // Check for memory leaks
      const avgMemoryIncrease = memorySnapshots.reduce((a, b) => a + b, 0) / memorySnapshots.length;
      const lastThreeAvg = memorySnapshots.slice(-3).reduce((a, b) => a + b, 0) / 3;

      logger.info('Memory usage analysis', {
        avgMemoryIncrease,
        lastThreeAvg,
        snapshots: memorySnapshots,
      });

      // Memory should stabilize (last 3 iterations shouldn't be significantly higher)
      expect(lastThreeAvg).toBeLessThan(avgMemoryIncrease * 1.5);
    }, 300000);
  });

  describe('Database Connection Pool', () => {
    it('should handle connection pool exhaustion gracefully', async () => {
      const concurrentQueries = 100;

      const queryPromises = Array.from({ length: concurrentQueries }, async (_, i) => {
        const { data, error } = await supabaseClient
          .from('practice_areas')
          .select('*')
          .limit(10);

        return { success: !error, index: i };
      });

      const results = await Promise.allSettled(queryPromises);
      const successCount = results.filter(
        r => r.status === 'fulfilled' && r.value.success
      ).length;

      logger.info('Connection pool test', {
        concurrentQueries,
        successCount,
        failureCount: concurrentQueries - successCount,
      });

      // Should handle most queries successfully
      expect(successCount).toBeGreaterThan(concurrentQueries * 0.9);
    }, 60000);
  });

  describe('Rate Limiting', () => {
    it('should respect API rate limits', async () => {
      const requestCount = 150; // Exceed typical rate limit
      const startTime = Date.now();
      let successCount = 0;
      let rateLimitedCount = 0;

      for (let i = 0; i < requestCount; i++) {
        try {
          await hygraphClient.query(`
            query {
              practiceAreas(first: 1) {
                id
              }
            }
          `);
          successCount++;
        } catch (error) {
          if (error instanceof Error && error.message.includes('rate limit')) {
            rateLimitedCount++;
          }
        }
      }

      const duration = Date.now() - startTime;

      logger.info('Rate limiting test', {
        requestCount,
        successCount,
        rateLimitedCount,
        duration,
      });

      // Should handle rate limiting gracefully
      expect(successCount + rateLimitedCount).toBe(requestCount);
    }, 120000);
  });

  describe('Webhook Processing Performance', () => {
    it('should process webhook backlog within SLA', async () => {
      const webhookCount = 100;
      const maxProcessingTime = 30000; // 30 seconds SLA

      const webhooks = Array.from({ length: webhookCount }, (_, i) => ({
        id: `webhook-${i}`,
        type: 'practice_area.created',
        data: {
          id: `test-${i}`,
          name: `Webhook Test ${i}`,
        },
        timestamp: new Date().toISOString(),
      }));

      const startTime = Date.now();

      // Process webhooks
      const processPromises = webhooks.map(webhook =>
        syncService.processWebhook(webhook)
      );

      await Promise.allSettled(processPromises);

      const processingTime = Date.now() - startTime;
      const avgTimePerWebhook = processingTime / webhookCount;

      logger.info('Webhook processing performance', {
        webhookCount,
        processingTime,
        avgTimePerWebhook,
      });

      expect(processingTime).toBeLessThan(maxProcessingTime);
      expect(avgTimePerWebhook).toBeLessThan(300); // < 300ms per webhook
    }, 60000);
  });
});
