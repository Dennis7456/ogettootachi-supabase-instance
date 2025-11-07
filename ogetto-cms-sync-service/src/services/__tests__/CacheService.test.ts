/**
 * Cache Service Tests
 */

import { describe, it, expect, beforeAll, afterAll, beforeEach } from 'vitest';
import { CacheService } from '../CacheService';

describe('CacheService', () => {
  let cacheService: CacheService;

  beforeAll(async () => {
    cacheService = new CacheService();
    
    // Only initialize if Redis is available
    try {
      await cacheService.initialize();
    } catch (error) {
      console.log('Redis not available, skipping cache tests');
    }
  });

  afterAll(async () => {
    if (cacheService.isConnected()) {
      await cacheService.shutdown();
    }
  });

  beforeEach(async () => {
    if (cacheService.isConnected()) {
      await cacheService.clear();
    }
  });

  describe('Basic Operations', () => {
    it('should set and get a value', async () => {
      if (!cacheService.isConnected()) {
        console.log('Skipping test - Redis not connected');
        return;
      }

      const key = 'test-key';
      const value = { data: 'test-value', number: 42 };

      await cacheService.set(key, value, 60);
      const retrieved = await cacheService.get(key);

      expect(retrieved).toEqual(value);
    });

    it('should return null for non-existent key', async () => {
      if (!cacheService.isConnected()) {
        console.log('Skipping test - Redis not connected');
        return;
      }

      const retrieved = await cacheService.get('non-existent-key');
      expect(retrieved).toBeNull();
    });

    it('should delete a key', async () => {
      if (!cacheService.isConnected()) {
        console.log('Skipping test - Redis not connected');
        return;
      }

      const key = 'test-key';
      await cacheService.set(key, 'value', 60);
      
      const exists = await cacheService.exists(key);
      expect(exists).toBe(true);

      await cacheService.delete(key);
      
      const existsAfter = await cacheService.exists(key);
      expect(existsAfter).toBe(false);
    });

    it('should delete keys by pattern', async () => {
      if (!cacheService.isConnected()) {
        console.log('Skipping test - Redis not connected');
        return;
      }

      await cacheService.set('user:1', 'data1', 60);
      await cacheService.set('user:2', 'data2', 60);
      await cacheService.set('post:1', 'data3', 60);

      const deleted = await cacheService.deletePattern('user:*');
      expect(deleted).toBe(2);

      const user1Exists = await cacheService.exists('user:1');
      const user2Exists = await cacheService.exists('user:2');
      const post1Exists = await cacheService.exists('post:1');

      expect(user1Exists).toBe(false);
      expect(user2Exists).toBe(false);
      expect(post1Exists).toBe(true);
    });
  });

  describe('Get-or-Set Pattern', () => {
    it('should fetch and cache data on cache miss', async () => {
      if (!cacheService.isConnected()) {
        console.log('Skipping test - Redis not connected');
        return;
      }

      let fetchCount = 0;
      const fetchFn = async () => {
        fetchCount++;
        return { data: 'fetched-data' };
      };

      const result1 = await cacheService.getOrSet('test-key', fetchFn, 60);
      expect(result1).toEqual({ data: 'fetched-data' });
      expect(fetchCount).toBe(1);

      // Second call should use cache
      const result2 = await cacheService.getOrSet('test-key', fetchFn, 60);
      expect(result2).toEqual({ data: 'fetched-data' });
      expect(fetchCount).toBe(1); // Should not fetch again
    });
  });

  describe('Counter Operations', () => {
    it('should increment a counter', async () => {
      if (!cacheService.isConnected()) {
        console.log('Skipping test - Redis not connected');
        return;
      }

      const key = 'counter';
      
      const count1 = await cacheService.increment(key, 1);
      expect(count1).toBe(1);

      const count2 = await cacheService.increment(key, 5);
      expect(count2).toBe(6);
    });
  });

  describe('TTL Operations', () => {
    it('should set and get TTL', async () => {
      if (!cacheService.isConnected()) {
        console.log('Skipping test - Redis not connected');
        return;
      }

      const key = 'test-key';
      await cacheService.set(key, 'value', 60);

      const ttl = await cacheService.ttl(key);
      expect(ttl).toBeGreaterThan(0);
      expect(ttl).toBeLessThanOrEqual(60);
    });

    it('should update TTL', async () => {
      if (!cacheService.isConnected()) {
        console.log('Skipping test - Redis not connected');
        return;
      }

      const key = 'test-key';
      await cacheService.set(key, 'value', 60);

      await cacheService.expire(key, 120);

      const ttl = await cacheService.ttl(key);
      expect(ttl).toBeGreaterThan(60);
      expect(ttl).toBeLessThanOrEqual(120);
    });
  });

  describe('Statistics', () => {
    it('should return cache statistics', async () => {
      if (!cacheService.isConnected()) {
        console.log('Skipping test - Redis not connected');
        return;
      }

      await cacheService.set('key1', 'value1', 60);
      await cacheService.set('key2', 'value2', 60);

      const stats = await cacheService.getStats();
      
      expect(stats.connected).toBe(true);
      expect(stats.keys).toBeGreaterThanOrEqual(2);
      expect(stats.memory).toBeTruthy();
    });
  });

  describe('Health Check', () => {
    it('should perform health check', async () => {
      if (!cacheService.isConnected()) {
        console.log('Skipping test - Redis not connected');
        return;
      }

      const healthy = await cacheService.healthCheck();
      expect(healthy).toBe(true);
    });
  });
});
