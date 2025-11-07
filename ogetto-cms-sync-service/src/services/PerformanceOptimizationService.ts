/**
 * Performance Optimization Service
 * Integrates caching, query optimization, and CDN for improved performance
 */

import { cacheService } from './CacheService';
import { hygraphClient } from '../clients/HygraphClient';
import { supabaseClient } from '../clients/SupabaseClient';
import { cdnManager, CDN_CACHE_PROFILES } from '../config/cdn';
import { databaseManager } from '../utils/database';
import { logger } from '../utils/logger';
import { EntityType } from '../types';

/**
 * Cache key prefixes for different entity types
 */
const CACHE_KEYS = {
  PRACTICE_AREA: 'pa',
  TEAM_MEMBER: 'tm',
  INSIGHT: 'insight',
  RESOURCE: 'resource',
  JOB_POSTING: 'job',
  SYNC_METADATA: 'sync',
  REFERENCE_MAPPING: 'ref'
} as const;

/**
 * Cache TTL values (in seconds)
 */
const CACHE_TTL = {
  SHORT: 60, // 1 minute
  MEDIUM: 300, // 5 minutes
  LONG: 1800, // 30 minutes
  VERY_LONG: 3600 // 1 hour
} as const;

/**
 * Performance Optimization Service
 */
export class PerformanceOptimizationService {
  /**
   * Get practice area with caching
   */
  async getPracticeArea(id: string, useCache: boolean = true): Promise<any> {
    const cacheKey = `${CACHE_KEYS.PRACTICE_AREA}:${id}`;

    if (useCache) {
      return cacheService.getOrSet(
        cacheKey,
        () => hygraphClient.getPracticeArea(id),
        CACHE_TTL.LONG
      );
    }

    return hygraphClient.getPracticeArea(id);
  }

  /**
   * List practice areas with caching
   */
  async listPracticeAreas(useCache: boolean = true): Promise<any[]> {
    const cacheKey = `${CACHE_KEYS.PRACTICE_AREA}:list`;

    if (useCache) {
      return cacheService.getOrSet(
        cacheKey,
        () => hygraphClient.listPracticeAreas(),
        CACHE_TTL.MEDIUM
      );
    }

    return hygraphClient.listPracticeAreas();
  }

  /**
   * Get team member with caching
   */
  async getTeamMember(id: string, useCache: boolean = true): Promise<any> {
    const cacheKey = `${CACHE_KEYS.TEAM_MEMBER}:${id}`;

    if (useCache) {
      return cacheService.getOrSet(
        cacheKey,
        () => hygraphClient.getTeamMember(id),
        CACHE_TTL.LONG
      );
    }

    return hygraphClient.getTeamMember(id);
  }

  /**
   * List team members with caching
   */
  async listTeamMembers(useCache: boolean = true): Promise<any[]> {
    const cacheKey = `${CACHE_KEYS.TEAM_MEMBER}:list`;

    if (useCache) {
      return cacheService.getOrSet(
        cacheKey,
        () => hygraphClient.listTeamMembers(),
        CACHE_TTL.MEDIUM
      );
    }

    return hygraphClient.listTeamMembers();
  }

  /**
   * Get insight with caching
   */
  async getInsight(id: string, useCache: boolean = true): Promise<any> {
    const cacheKey = `${CACHE_KEYS.INSIGHT}:${id}`;

    if (useCache) {
      return cacheService.getOrSet(
        cacheKey,
        () => hygraphClient.getInsight(id),
        CACHE_TTL.MEDIUM
      );
    }

    return hygraphClient.getInsight(id);
  }

  /**
   * List insights with caching
   */
  async listInsights(useCache: boolean = true): Promise<any[]> {
    const cacheKey = `${CACHE_KEYS.INSIGHT}:list`;

    if (useCache) {
      return cacheService.getOrSet(
        cacheKey,
        () => hygraphClient.listInsights(),
        CACHE_TTL.SHORT
      );
    }

    return hygraphClient.listInsights();
  }

  /**
   * Get resource with caching
   */
  async getResource(id: string, useCache: boolean = true): Promise<any> {
    const cacheKey = `${CACHE_KEYS.RESOURCE}:${id}`;

    if (useCache) {
      return cacheService.getOrSet(
        cacheKey,
        () => hygraphClient.getResource(id),
        CACHE_TTL.LONG
      );
    }

    return hygraphClient.getResource(id);
  }

  /**
   * List resources with caching
   */
  async listResources(useCache: boolean = true): Promise<any[]> {
    const cacheKey = `${CACHE_KEYS.RESOURCE}:list`;

    if (useCache) {
      return cacheService.getOrSet(
        cacheKey,
        () => hygraphClient.listResources(),
        CACHE_TTL.MEDIUM
      );
    }

    return hygraphClient.listResources();
  }

  /**
   * Get job posting with caching
   */
  async getJobPosting(id: string, useCache: boolean = true): Promise<any> {
    const cacheKey = `${CACHE_KEYS.JOB_POSTING}:${id}`;

    if (useCache) {
      return cacheService.getOrSet(
        cacheKey,
        () => hygraphClient.getJobPosting(id),
        CACHE_TTL.MEDIUM
      );
    }

    return hygraphClient.getJobPosting(id);
  }

  /**
   * List job postings with caching
   */
  async listJobPostings(useCache: boolean = true): Promise<any[]> {
    const cacheKey = `${CACHE_KEYS.JOB_POSTING}:list`;

    if (useCache) {
      return cacheService.getOrSet(
        cacheKey,
        () => hygraphClient.listJobPostings(),
        CACHE_TTL.SHORT
      );
    }

    return hygraphClient.listJobPostings();
  }

  /**
   * Get reference mappings with caching
   */
  async getReferenceMappings(entityType: EntityType, useCache: boolean = true): Promise<any[]> {
    const cacheKey = `${CACHE_KEYS.REFERENCE_MAPPING}:${entityType}`;

    if (useCache) {
      return cacheService.getOrSet(
        cacheKey,
        () => supabaseClient.getReferenceMappings(entityType),
        CACHE_TTL.MEDIUM
      );
    }

    return supabaseClient.getReferenceMappings(entityType);
  }

  /**
   * Get sync metadata with caching
   */
  async getSyncMetadata(
    hygraphId: string,
    entityType: EntityType,
    useCache: boolean = true
  ): Promise<any> {
    const cacheKey = `${CACHE_KEYS.SYNC_METADATA}:${entityType}:${hygraphId}`;

    if (useCache) {
      return cacheService.getOrSet(
        cacheKey,
        () => supabaseClient.getSyncMetadata(hygraphId, entityType),
        CACHE_TTL.SHORT
      );
    }

    return supabaseClient.getSyncMetadata(hygraphId, entityType);
  }

  /**
   * Invalidate cache for entity
   */
  async invalidateEntityCache(entityType: EntityType, id?: string): Promise<number> {
    const prefix = this.getCachePrefix(entityType);

    if (id) {
      // Invalidate specific entity
      await cacheService.delete(`${prefix}:${id}`);
      return 1;
    } else {
      // Invalidate all entities of this type
      const pattern = `${prefix}:*`;
      return cacheService.deletePattern(pattern);
    }
  }

  /**
   * Invalidate all caches for entity type
   */
  async invalidateAllCaches(entityType: EntityType): Promise<void> {
    const prefix = this.getCachePrefix(entityType);

    await Promise.all([
      cacheService.deletePattern(`${prefix}:*`),
      cacheService.delete(`${prefix}:list`),
      cacheService.deletePattern(`${CACHE_KEYS.SYNC_METADATA}:${entityType}:*`),
      cacheService.deletePattern(`${CACHE_KEYS.REFERENCE_MAPPING}:${entityType}`)
    ]);

    logger.info(`Invalidated all caches for entity type: ${entityType}`);
  }

  /**
   * Warm cache for frequently accessed data
   */
  async warmFrequentlyAccessedData(): Promise<void> {
    logger.info('Warming cache for frequently accessed data');

    try {
      await Promise.all([
        // Warm practice areas
        this.listPracticeAreas(true),

        // Warm team members
        this.listTeamMembers(true),

        // Warm active job postings
        this.listJobPostings(true),

        // Warm recent insights
        this.listInsights(true)
      ]);

      logger.info('Cache warming completed successfully');
    } catch (error) {
      logger.error('Error warming cache:', error);
    }
  }

  /**
   * Purge CDN cache for entity
   */
  async purgeCDNCache(entityType: EntityType, slug?: string): Promise<void> {
    if (!cdnManager.isEnabled()) {
      logger.debug('CDN not enabled, skipping purge');
      return;
    }

    const urls: string[] = [];

    // Build URLs to purge based on entity type
    switch (entityType) {
      case EntityType.PRACTICE_AREA:
        if (slug) {
          urls.push(`/practice-areas/${slug}`);
        }
        urls.push('/practice-areas');
        break;

      case EntityType.TEAM_MEMBER:
        if (slug) {
          urls.push(`/team/${slug}`);
        }
        urls.push('/team');
        break;

      case EntityType.INSIGHT:
        if (slug) {
          urls.push(`/insights/${slug}`);
        }
        urls.push('/insights');
        break;

      case EntityType.RESOURCE:
        if (slug) {
          urls.push(`/resources/${slug}`);
        }
        urls.push('/resources');
        break;

      case EntityType.JOB_POSTING:
        if (slug) {
          urls.push(`/careers/${slug}`);
        }
        urls.push('/careers');
        break;
    }

    if (urls.length > 0) {
      const result = await cdnManager.purgeCache(urls);
      logger.info('CDN cache purged', {
        entityType,
        slug,
        purgedCount: result.purgedCount,
        errors: result.errors
      });
    }
  }

  /**
   * Get optimized query with connection pooling
   */
  async executeOptimizedQuery<T = any>(
    sql: string,
    params?: any[],
    usePrepared: boolean = false
  ): Promise<T[]> {
    if (usePrepared) {
      // Use prepared statement for repeated queries
      const queryName = `prepared_${Buffer.from(sql).toString('base64').slice(0, 20)}`;
      return databaseManager.preparedQuery<T>(queryName, sql, params);
    }

    return databaseManager.query<T>(sql, params);
  }

  /**
   * Execute batch queries for improved performance
   */
  async executeBatchQueries<T = any>(
    queries: Array<{ text: string; params?: any[] }>
  ): Promise<T[][]> {
    return databaseManager.batchQuery<T>(queries);
  }

  /**
   * Get database pool statistics
   */
  getPoolStats(): {
    totalCount: number;
    idleCount: number;
    waitingCount: number;
  } | null {
    return databaseManager.getPoolStats();
  }

  /**
   * Get cache statistics
   */
  async getCacheStats(): Promise<{
    connected: boolean;
    keys: number;
    memory: string;
  }> {
    return cacheService.getStats();
  }

  /**
   * Get CDN cache control header for entity type
   */
  getCacheControlHeader(entityType: EntityType): string {
    let profile;

    switch (entityType) {
      case EntityType.PRACTICE_AREA:
      case EntityType.TEAM_MEMBER:
        profile = CDN_CACHE_PROFILES.static;
        break;

      case EntityType.INSIGHT:
      case EntityType.RESOURCE:
      case EntityType.JOB_POSTING:
        profile = CDN_CACHE_PROFILES.dynamic;
        break;

      default:
        profile = CDN_CACHE_PROFILES.api;
    }

    return cdnManager.generateCacheControl(profile);
  }

  /**
   * Get cache prefix for entity type
   */
  private getCachePrefix(entityType: EntityType): string {
    switch (entityType) {
      case EntityType.PRACTICE_AREA:
        return CACHE_KEYS.PRACTICE_AREA;
      case EntityType.TEAM_MEMBER:
        return CACHE_KEYS.TEAM_MEMBER;
      case EntityType.INSIGHT:
        return CACHE_KEYS.INSIGHT;
      case EntityType.RESOURCE:
        return CACHE_KEYS.RESOURCE;
      case EntityType.JOB_POSTING:
        return CACHE_KEYS.JOB_POSTING;
      default:
        throw new Error(`Unknown entity type: ${entityType}`);
    }
  }

  /**
   * Health check for performance services
   */
  async healthCheck(): Promise<{
    cache: boolean;
    database: { supabase: boolean; postgres: boolean };
    cdn: boolean;
  }> {
    const [cacheHealth, dbHealth] = await Promise.all([
      cacheService.healthCheck(),
      databaseManager.healthCheck()
    ]);

    return {
      cache: cacheHealth,
      database: dbHealth,
      cdn: cdnManager.isEnabled()
    };
  }
}

// Export singleton instance
export const performanceService = new PerformanceOptimizationService();
