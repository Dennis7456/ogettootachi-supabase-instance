# Caching and Performance Optimization

This document describes the caching and performance optimization features implemented in the sync service.

## Overview

The sync service implements a multi-layered caching and performance optimization strategy:

1. **Redis Caching** - In-memory caching for frequently accessed data
2. **Database Connection Pooling** - Optimized PostgreSQL connections
3. **CDN Integration** - Static content delivery and cache management
4. **Query Optimization** - Prepared statements and batch queries

## Redis Caching

### Features

- **Automatic Cache Management**: Get-or-set pattern for seamless caching
- **TTL Support**: Configurable time-to-live for cache entries
- **Pattern-based Invalidation**: Bulk cache invalidation using patterns
- **Health Monitoring**: Built-in health checks and statistics

### Usage

```typescript
import { cacheService } from './services/CacheService';

// Simple get/set
await cacheService.set('key', { data: 'value' }, 300); // 5 minutes TTL
const value = await cacheService.get('key');

// Get-or-set pattern
const data = await cacheService.getOrSet(
  'expensive-query',
  async () => {
    // Fetch data from database or API
    return await fetchExpensiveData();
  },
  600 // 10 minutes TTL
);

// Invalidate cache
await cacheService.delete('key');
await cacheService.deletePattern('user:*'); // Delete all keys matching pattern

// Get statistics
const stats = await cacheService.getStats();
console.log(`Cache keys: ${stats.keys}, Memory: ${stats.memory}`);
```

### HTTP Response Caching

The cache middleware provides automatic HTTP response caching:

```typescript
import { cacheMiddleware } from './middleware/cache';

// Cache GET requests for 5 minutes
app.get('/api/practice-areas', 
  cacheMiddleware({ ttl: 300 }),
  async (req, res) => {
    const areas = await getPracticeAreas();
    res.json(areas);
  }
);

// Cache with custom key generation
app.get('/api/insights',
  cacheMiddleware({
    ttl: 300,
    keyPrefix: 'insights',
    varyBy: ['userId', 'category']
  }),
  async (req, res) => {
    const insights = await getInsights(req.query);
    res.json(insights);
  }
);
```

### Cache Invalidation

Automatically invalidate cache on data changes:

```typescript
import { invalidateCacheMiddleware } from './middleware/cache';

// Invalidate practice areas cache on update
app.put('/api/practice-areas/:id',
  invalidateCacheMiddleware(['pa:*', 'http:GET:/api/practice-areas']),
  async (req, res) => {
    await updatePracticeArea(req.params.id, req.body);
    res.json({ success: true });
  }
);
```

## Database Connection Pooling

### Configuration

The database manager uses PostgreSQL connection pooling for optimal performance:

```typescript
// Automatic configuration from environment
await databaseManager.initialize({
  supabaseUrl: process.env.SUPABASE_URL,
  supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY,
  postgresUrl: process.env.DATABASE_URL,
  maxConnections: 20, // Pool size
  connectionTimeoutMs: 5000
});
```

### Pool Settings

- **Max Connections**: 20 (configurable)
- **Min Connections**: 2 (always kept alive)
- **Idle Timeout**: 30 seconds
- **Connection Reuse**: 7500 queries per connection
- **Automatic Reconnection**: Built-in retry logic

### Usage

```typescript
import { databaseManager } from './utils/database';

// Simple query with automatic connection management
const results = await databaseManager.query(
  'SELECT * FROM practice_areas WHERE active = $1',
  [true]
);

// Transaction support
await databaseManager.transaction(async (client) => {
  await client.query('UPDATE practice_areas SET name = $1 WHERE id = $2', ['New Name', id]);
  await client.query('INSERT INTO audit_log (action, entity_id) VALUES ($1, $2)', ['update', id]);
});

// Prepared statements for repeated queries
const results = await databaseManager.preparedQuery(
  'get_practice_area',
  'SELECT * FROM practice_areas WHERE id = $1',
  [id]
);

// Batch queries
const results = await databaseManager.batchQuery([
  { text: 'SELECT * FROM practice_areas', params: [] },
  { text: 'SELECT * FROM team_members', params: [] },
  { text: 'SELECT * FROM insights', params: [] }
]);

// Monitor pool health
const stats = databaseManager.getPoolStats();
console.log(`Total: ${stats.totalCount}, Idle: ${stats.idleCount}, Waiting: ${stats.waitingCount}`);
```

## CDN Integration

### Configuration

Configure CDN settings in `.env`:

```bash
CDN_ENABLED=true
CDN_PROVIDER=cloudflare
CDN_BASE_URL=https://cdn.example.com
CDN_API_KEY=your-api-key
CDN_ZONE_ID=your-zone-id
```

### Supported Providers

- **Cloudflare** - Full support for cache purging
- **CloudFront** - Placeholder (requires AWS SDK)
- **Fastly** - Individual URL purging
- **Custom** - Custom purge endpoint

### Usage

```typescript
import { cdnManager, CDN_CACHE_PROFILES } from './config/cdn';

// Get CDN URL for a resource
const cdnUrl = cdnManager.getCDNUrl('/images/logo.png');
// Returns: https://cdn.example.com/images/logo.png

// Generate Cache-Control header
const cacheControl = cdnManager.generateCacheControl(CDN_CACHE_PROFILES.static);
res.setHeader('Cache-Control', cacheControl);

// Purge specific URLs
await cdnManager.purgeCache([
  'https://example.com/practice-areas',
  'https://example.com/practice-areas/corporate-law'
]);

// Purge all cache (Cloudflare only)
await cdnManager.purgeAll();
```

### Cache Profiles

Pre-configured cache profiles for common content types:

```typescript
// Static assets - 1 year
CDN_CACHE_PROFILES.static
// max-age=31536000, s-maxage=31536000, public, stale-while-revalidate=86400

// API responses - 5 minutes
CDN_CACHE_PROFILES.api
// max-age=300, s-maxage=300, public, stale-while-revalidate=60

// Dynamic content - 1 minute
CDN_CACHE_PROFILES.dynamic
// max-age=60, s-maxage=60, public, stale-while-revalidate=30

// Private content - no CDN caching
CDN_CACHE_PROFILES.private
// max-age=0, private, no-cache

// No caching
CDN_CACHE_PROFILES.noCache
// no-store, no-cache
```

## Performance Optimization Service

The `PerformanceOptimizationService` provides a unified interface for all performance features:

```typescript
import { performanceService } from './services/PerformanceOptimizationService';

// Get data with automatic caching
const practiceAreas = await performanceService.listPracticeAreas();
const teamMembers = await performanceService.listTeamMembers();

// Bypass cache when needed
const freshData = await performanceService.getPracticeArea(id, false);

// Invalidate cache for entity
await performanceService.invalidateEntityCache(EntityType.PRACTICE_AREA, id);
await performanceService.invalidateAllCaches(EntityType.PRACTICE_AREA);

// Warm cache for frequently accessed data
await performanceService.warmFrequentlyAccessedData();

// Purge CDN cache
await performanceService.purgeCDNCache(EntityType.PRACTICE_AREA, 'corporate-law');

// Execute optimized queries
const results = await performanceService.executeOptimizedQuery(
  'SELECT * FROM practice_areas WHERE active = $1',
  [true],
  true // Use prepared statement
);

// Get performance metrics
const cacheStats = await performanceService.getCacheStats();
const poolStats = performanceService.getPoolStats();
const health = await performanceService.healthCheck();
```

## Cache Warming

Pre-populate cache with frequently accessed data:

```typescript
import { warmCache, warmCacheBatch } from './middleware/cache';

// Warm single cache entry
await warmCache(
  'practice-areas:list',
  async () => await hygraphClient.listPracticeAreas(),
  1800 // 30 minutes
);

// Warm multiple entries
await warmCacheBatch([
  {
    key: 'practice-areas:list',
    fetchFn: () => hygraphClient.listPracticeAreas(),
    ttl: 1800
  },
  {
    key: 'team-members:list',
    fetchFn: () => hygraphClient.listTeamMembers(),
    ttl: 1800
  },
  {
    key: 'insights:list',
    fetchFn: () => hygraphClient.listInsights(),
    ttl: 300
  }
]);
```

## Best Practices

### 1. Cache TTL Selection

- **Static Content**: 30-60 minutes (practice areas, team members)
- **Dynamic Content**: 1-5 minutes (insights, job postings)
- **User-Specific Data**: No caching or very short TTL (< 1 minute)
- **Analytics Data**: 5-10 minutes

### 2. Cache Invalidation

- Invalidate specific keys when data changes
- Use pattern-based invalidation for related data
- Purge CDN cache after invalidating Redis cache
- Consider stale-while-revalidate for better UX

### 3. Database Queries

- Use prepared statements for repeated queries
- Batch related queries when possible
- Monitor pool statistics to detect bottlenecks
- Use transactions for multi-step operations

### 4. CDN Usage

- Serve static assets through CDN
- Use appropriate Cache-Control headers
- Implement cache purging on content updates
- Monitor CDN hit rates and adjust TTLs

### 5. Monitoring

```typescript
// Regular health checks
setInterval(async () => {
  const health = await performanceService.healthCheck();
  
  if (!health.cache) {
    logger.error('Cache service unhealthy');
  }
  
  if (!health.database.postgres) {
    logger.error('Database connection unhealthy');
  }
  
  const poolStats = performanceService.getPoolStats();
  if (poolStats && poolStats.waitingCount > 5) {
    logger.warn('High database connection wait count', poolStats);
  }
}, 60000); // Every minute
```

## Performance Metrics

### Cache Hit Rate

Monitor cache effectiveness:

```typescript
const stats = await cacheService.getStats();
console.log(`Cache keys: ${stats.keys}`);
console.log(`Memory usage: ${stats.memory}`);
```

### Database Pool Utilization

Monitor connection pool:

```typescript
const poolStats = databaseManager.getPoolStats();
const utilization = (poolStats.totalCount - poolStats.idleCount) / poolStats.totalCount;
console.log(`Pool utilization: ${(utilization * 100).toFixed(2)}%`);
```

### Response Times

Add timing middleware:

```typescript
app.use((req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = Date.now() - start;
    logger.info('Request completed', {
      method: req.method,
      path: req.path,
      status: res.statusCode,
      duration,
      cached: res.getHeader('X-Cache') === 'HIT'
    });
  });
  
  next();
});
```

## Troubleshooting

### Cache Not Working

1. Check Redis connection: `await cacheService.healthCheck()`
2. Verify Redis URL in environment variables
3. Check cache TTL values
4. Review cache key generation logic

### High Database Connection Wait Times

1. Increase pool size in configuration
2. Optimize slow queries
3. Use prepared statements for repeated queries
4. Consider read replicas for read-heavy workloads

### CDN Cache Not Purging

1. Verify CDN credentials in environment
2. Check CDN provider configuration
3. Review purge endpoint URLs
4. Monitor CDN API rate limits

### Memory Issues

1. Monitor Redis memory usage
2. Adjust cache TTLs to reduce memory footprint
3. Implement cache size limits
4. Use cache eviction policies (LRU)

## Configuration Reference

### Environment Variables

```bash
# Redis
REDIS_URL=redis://localhost:6379
REDIS_PASSWORD=optional-password

# Database
DATABASE_URL=postgresql://user:pass@host:5432/db

# CDN
CDN_ENABLED=true
CDN_PROVIDER=cloudflare|cloudfront|fastly|custom
CDN_BASE_URL=https://cdn.example.com
CDN_API_KEY=your-api-key
CDN_ZONE_ID=your-zone-id
```

### Cache TTL Constants

```typescript
const CACHE_TTL = {
  SHORT: 60,        // 1 minute
  MEDIUM: 300,      // 5 minutes
  LONG: 1800,       // 30 minutes
  VERY_LONG: 3600   // 1 hour
};
```

### Pool Configuration

```typescript
{
  max: 20,                    // Maximum connections
  min: 2,                     // Minimum connections
  connectionTimeoutMillis: 5000,
  idleTimeoutMillis: 30000,
  maxUses: 7500,
  allowExitOnIdle: false
}
```
