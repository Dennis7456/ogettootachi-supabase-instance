/**
 * HTTP Response Caching Middleware
 * Provides caching for frequently accessed API endpoints
 */

import { Request, Response, NextFunction } from 'express';
import { cacheService } from '../services/CacheService';
import { logger } from '../utils/logger';

export interface CacheOptions {
  ttl?: number; // Time to live in seconds
  keyPrefix?: string;
  varyBy?: string[]; // Request properties to vary cache by (e.g., ['userId', 'query'])
  skipCache?: (req: Request) => boolean;
}

/**
 * Generate cache key from request
 */
function generateCacheKey(req: Request, options: CacheOptions): string {
  const prefix = options.keyPrefix || 'http';
  const path = req.path;
  const method = req.method;

  let key = `${prefix}:${method}:${path}`;

  // Add query parameters to key
  if (Object.keys(req.query).length > 0) {
    const queryString = JSON.stringify(req.query);
    key += `:query:${queryString}`;
  }

  // Add custom vary-by parameters
  if (options.varyBy) {
    for (const param of options.varyBy) {
      const value = (req as any)[param] || req.query[param] || req.headers[param];
      if (value) {
        key += `:${param}:${value}`;
      }
    }
  }

  return key;
}

/**
 * Cache middleware factory
 */
export function cacheMiddleware(options: CacheOptions = {}) {
  const ttl = options.ttl || 300; // Default 5 minutes

  return async (req: Request, res: Response, next: NextFunction) => {
    // Skip cache for non-GET requests
    if (req.method !== 'GET') {
      return next();
    }

    // Skip cache if custom condition is met
    if (options.skipCache && options.skipCache(req)) {
      return next();
    }

    // Check if cache is available
    if (!cacheService.isConnected()) {
      logger.debug('Cache not available, skipping cache middleware');
      return next();
    }

    const cacheKey = generateCacheKey(req, options);

    try {
      // Try to get cached response
      const cachedResponse = await cacheService.get<{
        status: number;
        headers: Record<string, string>;
        body: any;
      }>(cacheKey);

      if (cachedResponse) {
        logger.debug(`Cache hit: ${cacheKey}`);

        // Set cached headers
        Object.entries(cachedResponse.headers).forEach(([key, value]) => {
          res.setHeader(key, value);
        });

        // Add cache hit header
        res.setHeader('X-Cache', 'HIT');
        res.setHeader('X-Cache-Key', cacheKey);

        // Send cached response
        return res.status(cachedResponse.status).json(cachedResponse.body);
      }

      logger.debug(`Cache miss: ${cacheKey}`);

      // Store original res.json function
      const originalJson = res.json.bind(res);

      // Override res.json to cache the response
      res.json = function (body: any) {
        // Cache the response
        const responseToCache = {
          status: res.statusCode,
          headers: {
            'content-type': res.getHeader('content-type') as string || 'application/json'
          },
          body
        };

        cacheService.set(cacheKey, responseToCache, ttl).catch(err => {
          logger.error('Error caching response:', err);
        });

        // Add cache miss header
        res.setHeader('X-Cache', 'MISS');
        res.setHeader('X-Cache-Key', cacheKey);

        // Call original json function
        return originalJson(body);
      };

      next();
    } catch (error) {
      logger.error('Error in cache middleware:', error);
      next();
    }
  };
}

/**
 * Cache invalidation middleware
 * Invalidates cache entries based on patterns
 */
export function invalidateCacheMiddleware(patterns: string[]) {
  return async (req: Request, res: Response, next: NextFunction) => {
    // Store original res.json function
    const originalJson = res.json.bind(res);

    // Override res.json to invalidate cache after successful response
    res.json = function (body: any) {
      // Only invalidate on successful responses
      if (res.statusCode >= 200 && res.statusCode < 300) {
        // Invalidate cache patterns asynchronously
        Promise.all(
          patterns.map(pattern => cacheService.deletePattern(pattern))
        ).then(results => {
          const totalDeleted = results.reduce((sum, count) => sum + count, 0);
          if (totalDeleted > 0) {
            logger.info(`Invalidated ${totalDeleted} cache entries`);
          }
        }).catch(err => {
          logger.error('Error invalidating cache:', err);
        });
      }

      // Call original json function
      return originalJson(body);
    };

    next();
  };
}

/**
 * Cache warming utility
 * Pre-populate cache with frequently accessed data
 */
export async function warmCache(
  key: string,
  fetchFn: () => Promise<any>,
  ttl: number = 300
): Promise<void> {
  try {
    logger.info(`Warming cache for key: ${key}`);
    const data = await fetchFn();
    await cacheService.set(key, data, ttl);
    logger.info(`Cache warmed successfully: ${key}`);
  } catch (error) {
    logger.error(`Error warming cache for key ${key}:`, error);
  }
}

/**
 * Batch cache warming
 */
export async function warmCacheBatch(
  entries: Array<{
    key: string;
    fetchFn: () => Promise<any>;
    ttl?: number;
  }>
): Promise<void> {
  logger.info(`Warming cache for ${entries.length} entries`);

  const results = await Promise.allSettled(
    entries.map(entry => warmCache(entry.key, entry.fetchFn, entry.ttl))
  );

  const successful = results.filter(r => r.status === 'fulfilled').length;
  const failed = results.filter(r => r.status === 'rejected').length;

  logger.info(`Cache warming complete: ${successful} successful, ${failed} failed`);
}
