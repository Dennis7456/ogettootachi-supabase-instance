import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';

// Metrics storage (in production, use Prometheus client)
interface Metrics {
  httpRequestsTotal: Map<string, number>;
  httpRequestDuration: Map<string, number[]>;
  syncOperationsTotal: Map<string, number>;
  syncOperationsFailed: Map<string, number>;
  syncOperationDuration: number[];
  conflictQueueSize: number;
  webhookProcessingDelay: number[];
  webhookProcessingFailed: number;
  rateLimitExceeded: number;
}

const metrics: Metrics = {
  httpRequestsTotal: new Map(),
  httpRequestDuration: new Map(),
  syncOperationsTotal: new Map(),
  syncOperationsFailed: new Map(),
  syncOperationDuration: [],
  conflictQueueSize: 0,
  webhookProcessingDelay: [],
  webhookProcessingFailed: 0,
  rateLimitExceeded: 0,
};

/**
 * Middleware to track HTTP request metrics
 */
export function metricsMiddleware(req: Request, res: Response, next: NextFunction): void {
  const startTime = Date.now();
  const route = req.route?.path || req.path;
  const method = req.method;

  // Track request completion
  res.on('finish', () => {
    const duration = Date.now() - startTime;
    const status = res.statusCode;
    const key = `${method}_${route}_${status}`;

    // Increment request counter
    const currentCount = metrics.httpRequestsTotal.get(key) || 0;
    metrics.httpRequestsTotal.set(key, currentCount + 1);

    // Track request duration
    const durations = metrics.httpRequestDuration.get(key) || [];
    durations.push(duration);
    // Keep only last 1000 measurements
    if (durations.length > 1000) {
      durations.shift();
    }
    metrics.httpRequestDuration.set(key, durations);

    // Log slow requests
    if (duration > 2000) {
      logger.warn('Slow request detected', {
        method,
        route,
        duration,
        status,
      });
    }
  });

  next();
}

/**
 * Track sync operation metrics
 */
export function trackSyncOperation(
  entityType: string,
  operation: string,
  success: boolean,
  duration: number
): void {
  const key = `${entityType}_${operation}`;

  // Track total operations
  const currentCount = metrics.syncOperationsTotal.get(key) || 0;
  metrics.syncOperationsTotal.set(key, currentCount + 1);

  // Track failures
  if (!success) {
    const failureCount = metrics.syncOperationsFailed.get(key) || 0;
    metrics.syncOperationsFailed.set(key, failureCount + 1);
  }

  // Track duration
  metrics.syncOperationDuration.push(duration);
  if (metrics.syncOperationDuration.length > 1000) {
    metrics.syncOperationDuration.shift();
  }

  // Log slow sync operations
  if (duration > 30000) {
    logger.warn('Slow sync operation detected', {
      entityType,
      operation,
      duration,
      success,
    });
  }
}

/**
 * Update conflict queue size metric
 */
export function updateConflictQueueSize(size: number): void {
  metrics.conflictQueueSize = size;

  if (size > 100) {
    logger.warn('Large conflict queue backlog', { size });
  }
}

/**
 * Track webhook processing metrics
 */
export function trackWebhookProcessing(delay: number, success: boolean): void {
  metrics.webhookProcessingDelay.push(delay);
  if (metrics.webhookProcessingDelay.length > 1000) {
    metrics.webhookProcessingDelay.shift();
  }

  if (!success) {
    metrics.webhookProcessingFailed++;
  }

  if (delay > 60000) {
    logger.warn('Webhook processing delayed', { delay });
  }
}

/**
 * Track rate limit exceeded events
 */
export function trackRateLimitExceeded(): void {
  metrics.rateLimitExceeded++;
}

/**
 * Calculate percentile from array of values
 */
function calculatePercentile(values: number[], percentile: number): number {
  if (values.length === 0) return 0;

  const sorted = [...values].sort((a, b) => a - b);
  const index = Math.ceil((percentile / 100) * sorted.length) - 1;
  return sorted[index] || 0;
}

/**
 * Get current metrics snapshot
 */
export function getMetrics(): Record<string, unknown> {
  // Calculate aggregated metrics
  const httpRequestDurations: Record<string, unknown> = {};
  for (const [key, durations] of metrics.httpRequestDuration.entries()) {
    httpRequestDurations[key] = {
      p50: calculatePercentile(durations, 50),
      p95: calculatePercentile(durations, 95),
      p99: calculatePercentile(durations, 99),
      count: durations.length,
    };
  }

  return {
    http: {
      requests: Object.fromEntries(metrics.httpRequestsTotal),
      durations: httpRequestDurations,
    },
    sync: {
      operations: Object.fromEntries(metrics.syncOperationsTotal),
      failures: Object.fromEntries(metrics.syncOperationsFailed),
      duration: {
        p50: calculatePercentile(metrics.syncOperationDuration, 50),
        p95: calculatePercentile(metrics.syncOperationDuration, 95),
        p99: calculatePercentile(metrics.syncOperationDuration, 99),
      },
    },
    conflicts: {
      queueSize: metrics.conflictQueueSize,
    },
    webhooks: {
      processingDelay: {
        p50: calculatePercentile(metrics.webhookProcessingDelay, 50),
        p95: calculatePercentile(metrics.webhookProcessingDelay, 95),
        p99: calculatePercentile(metrics.webhookProcessingDelay, 99),
      },
      failed: metrics.webhookProcessingFailed,
    },
    rateLimit: {
      exceeded: metrics.rateLimitExceeded,
    },
    timestamp: new Date().toISOString(),
  };
}

/**
 * Reset metrics (useful for testing)
 */
export function resetMetrics(): void {
  metrics.httpRequestsTotal.clear();
  metrics.httpRequestDuration.clear();
  metrics.syncOperationsTotal.clear();
  metrics.syncOperationsFailed.clear();
  metrics.syncOperationDuration = [];
  metrics.conflictQueueSize = 0;
  metrics.webhookProcessingDelay = [];
  metrics.webhookProcessingFailed = 0;
  metrics.rateLimitExceeded = 0;
}

/**
 * Prometheus-compatible metrics endpoint format
 */
export function getPrometheusMetrics(): string {
  const lines: string[] = [];

  // HTTP request metrics
  lines.push('# HELP http_requests_total Total number of HTTP requests');
  lines.push('# TYPE http_requests_total counter');
  for (const [key, count] of metrics.httpRequestsTotal.entries()) {
    const [method, route, status] = key.split('_');
    lines.push(`http_requests_total{method="${method}",route="${route}",status="${status}"} ${count}`);
  }

  // Sync operation metrics
  lines.push('# HELP sync_operations_total Total number of sync operations');
  lines.push('# TYPE sync_operations_total counter');
  for (const [key, count] of metrics.syncOperationsTotal.entries()) {
    const [entityType, operation] = key.split('_');
    lines.push(`sync_operations_total{entity_type="${entityType}",operation="${operation}"} ${count}`);
  }

  lines.push('# HELP sync_operations_failed_total Total number of failed sync operations');
  lines.push('# TYPE sync_operations_failed_total counter');
  for (const [key, count] of metrics.syncOperationsFailed.entries()) {
    const [entityType, operation] = key.split('_');
    lines.push(`sync_operations_failed_total{entity_type="${entityType}",operation="${operation}"} ${count}`);
  }

  // Conflict queue size
  lines.push('# HELP conflict_queue_size Current size of conflict resolution queue');
  lines.push('# TYPE conflict_queue_size gauge');
  lines.push(`conflict_queue_size ${metrics.conflictQueueSize}`);

  // Webhook metrics
  lines.push('# HELP webhook_processing_failed_total Total number of failed webhook processing');
  lines.push('# TYPE webhook_processing_failed_total counter');
  lines.push(`webhook_processing_failed_total ${metrics.webhookProcessingFailed}`);

  // Rate limit metrics
  lines.push('# HELP rate_limit_exceeded_total Total number of rate limit exceeded events');
  lines.push('# TYPE rate_limit_exceeded_total counter');
  lines.push(`rate_limit_exceeded_total ${metrics.rateLimitExceeded}`);

  return lines.join('\n') + '\n';
}
