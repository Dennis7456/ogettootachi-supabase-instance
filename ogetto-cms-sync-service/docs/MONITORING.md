# Monitoring and Alerting Guide

This guide covers the monitoring and alerting setup for the Ogetto CMS Sync Service.

## Overview

The sync service includes comprehensive monitoring through:

- **Prometheus** - Metrics collection and storage
- **Grafana** - Visualization and dashboards
- **Health Checks** - Service availability monitoring
- **Alerting** - Email, webhook, and Slack notifications

## Metrics

### Available Metrics

#### HTTP Metrics
- `http_requests_total` - Total number of HTTP requests by method, route, and status
- `http_request_duration_seconds` - Request duration histogram

#### Sync Operation Metrics
- `sync_operations_total` - Total sync operations by entity type and operation
- `sync_operations_failed_total` - Failed sync operations
- `sync_operation_duration_seconds` - Sync operation duration histogram

#### Queue Metrics
- `bull_queue_waiting_count` - Number of jobs waiting in queue
- `bull_queue_active_count` - Number of active jobs
- `bull_queue_completed_count` - Total completed jobs
- `bull_queue_failed_count` - Total failed jobs

#### Conflict Resolution Metrics
- `conflict_queue_size` - Current size of conflict resolution queue
- `conflicts_resolved_total` - Total conflicts resolved
- `conflicts_manual_total` - Conflicts requiring manual resolution

#### Webhook Metrics
- `webhook_processing_delay_seconds` - Webhook processing delay
- `webhook_processing_failed_total` - Failed webhook processing attempts

#### Resource Metrics
- `process_resident_memory_bytes` - Memory usage
- `process_cpu_seconds_total` - CPU usage
- `nodejs_heap_size_total_bytes` - Node.js heap size

#### Database Metrics
- `pg_pool_size` - Database connection pool size
- `pg_pool_available` - Available database connections
- `db_query_duration_seconds` - Database query duration

#### Redis Metrics
- `redis_memory_used_bytes` - Redis memory usage
- `redis_connected_clients` - Number of connected clients
- `redis_commands_processed_total` - Total commands processed

### Accessing Metrics

#### Prometheus Format
```bash
curl http://localhost:3000/metrics
```

#### JSON Format (for debugging)
```bash
curl http://localhost:3000/metrics/json | jq
```

## Health Checks

### Health Check Endpoint

```bash
curl http://localhost:3000/health
```

Response:
```json
{
  "status": "healthy",
  "timestamp": "2024-01-07T10:30:00.000Z",
  "service": "ogetto-cms-sync-service",
  "services": {
    "hygraph": {
      "status": "healthy",
      "responseTime": 150,
      "lastCheck": "2024-01-07T10:30:00.000Z"
    },
    "supabase": {
      "status": "healthy",
      "responseTime": 80,
      "lastCheck": "2024-01-07T10:30:00.000Z"
    },
    "redis": {
      "status": "healthy",
      "responseTime": 5,
      "lastCheck": "2024-01-07T10:30:00.000Z"
    },
    "database": {
      "status": "healthy",
      "responseTime": 45,
      "lastCheck": "2024-01-07T10:30:00.000Z"
    }
  }
}
```

### Health Status Values

- `healthy` - Service is operating normally
- `degraded` - Service is slow but functional
- `unhealthy` - Service is not responding

## Prometheus Setup

### Configuration

Prometheus is configured in `monitoring/prometheus.yml`:

```yaml
global:
  scrape_interval: 15s
  evaluation_interval: 15s

scrape_configs:
  - job_name: 'sync-service'
    static_configs:
      - targets: ['sync-service:3000']
```

### Accessing Prometheus

- **URL**: http://localhost:9090
- **Query Examples**:
  - `rate(http_requests_total[5m])` - Request rate
  - `histogram_quantile(0.95, rate(sync_operation_duration_seconds_bucket[5m]))` - 95th percentile sync duration
  - `conflict_queue_size` - Current conflict queue size

## Grafana Setup

### Accessing Grafana

- **URL**: http://localhost:3001
- **Default Credentials**: admin/admin (change on first login)

### Pre-configured Dashboards

1. **Service Overview**
   - Request rate and latency
   - Error rates
   - Service health status

2. **Sync Operations**
   - Sync operation rates by entity type
   - Success/failure rates
   - Operation duration percentiles

3. **Queue Monitoring**
   - Queue depth over time
   - Processing rates
   - Failed job trends

4. **Resource Usage**
   - CPU and memory usage
   - Database connection pool
   - Redis memory usage

5. **Conflict Resolution**
   - Conflict queue size
   - Resolution rates
   - Manual intervention required

### Creating Custom Dashboards

1. Log in to Grafana
2. Click "+" → "Dashboard"
3. Add panels with Prometheus queries
4. Save dashboard

## Alerting

### Alert Configuration

Alerts are configured in `monitoring/alerts/sync-service-alerts.yml`.

### Alert Channels

#### Email Alerts

Configure in `.env`:
```env
SMTP_HOST=smtp.gmail.com
SMTP_PORT=587
SMTP_USER=your-email@gmail.com
SMTP_PASS=your-app-password
ALERT_EMAIL=admin@ogetto.com
```

#### Webhook Alerts

Configure in `.env`:
```env
ALERTING_WEBHOOK_URL=https://your-webhook-endpoint.com/alerts
```

#### Slack Alerts

Configure in `.env`:
```env
ALERTING_SLACK_WEBHOOK_URL=https://hooks.slack.com/services/YOUR/WEBHOOK/URL
```

### Alert Severity Levels

- **Info** - Informational alerts (e.g., rate limit exceeded)
- **Warning** - Issues requiring attention (e.g., high error rate, slow queries)
- **Critical** - Urgent issues requiring immediate action (e.g., service down, queue stalled)

### Predefined Alerts

#### Service Availability
- `SyncServiceDown` - Service is not responding
- `RedisDown` - Redis is not responding

#### Performance
- `HighErrorRate` - Error rate exceeds 5%
- `HighAPILatency` - 95th percentile latency > 2s
- `SyncLatencyHigh` - Sync operations taking > 30s

#### Sync Operations
- `SyncFailureRate` - High sync failure rate
- `ConflictQueueBacklog` - > 100 unresolved conflicts
- `QueueProcessingStalled` - Queue not processing jobs

#### Resources
- `HighMemoryUsage` - Memory usage > 1GB
- `HighCPUUsage` - CPU usage > 80%
- `DatabaseConnectionPoolExhausted` - < 2 available connections

### Testing Alerts

```bash
# Trigger a test alert
curl -X POST http://localhost:3000/api/test-alert \
  -H "Content-Type: application/json" \
  -d '{
    "severity": "warning",
    "title": "Test Alert",
    "message": "This is a test alert"
  }'
```

## Monitoring Best Practices

### 1. Set Appropriate Thresholds

- Start with conservative thresholds
- Adjust based on actual traffic patterns
- Avoid alert fatigue from too many notifications

### 2. Monitor Trends

- Look for gradual degradation
- Track metrics over time
- Set up trend-based alerts

### 3. Regular Review

- Review alert history weekly
- Adjust thresholds as needed
- Remove or modify noisy alerts

### 4. Dashboard Organization

- Create role-specific dashboards
- Use consistent color schemes
- Include context and documentation

### 5. Alert Response

- Document response procedures
- Assign alert ownership
- Track resolution times

## Troubleshooting

### Metrics Not Appearing

1. Check if metrics endpoint is accessible:
   ```bash
   curl http://localhost:3000/metrics
   ```

2. Verify Prometheus is scraping:
   ```bash
   curl http://localhost:9090/api/v1/targets
   ```

3. Check Prometheus logs:
   ```bash
   docker-compose logs prometheus
   ```

### Grafana Not Showing Data

1. Verify Prometheus datasource:
   - Go to Configuration → Data Sources
   - Test connection to Prometheus

2. Check query syntax in panels

3. Verify time range selection

### Alerts Not Firing

1. Check alert rules in Prometheus:
   ```bash
   curl http://localhost:9090/api/v1/rules
   ```

2. Verify alert configuration:
   ```bash
   cat monitoring/alerts/sync-service-alerts.yml
   ```

3. Check alerting service logs:
   ```bash
   docker-compose logs sync-service | grep -i alert
   ```

### Email Alerts Not Sending

1. Verify SMTP configuration in `.env`

2. Test email connectivity:
   ```bash
   telnet smtp.gmail.com 587
   ```

3. Check for authentication errors in logs

## Performance Optimization

### Reduce Metric Cardinality

- Avoid high-cardinality labels (e.g., user IDs, timestamps)
- Use aggregation for detailed metrics
- Set retention policies

### Optimize Query Performance

- Use recording rules for complex queries
- Pre-aggregate frequently used metrics
- Set appropriate scrape intervals

### Storage Management

- Configure retention period:
  ```yaml
  storage:
    tsdb:
      retention.time: 30d
      retention.size: 10GB
  ```

- Enable compression
- Regular cleanup of old data

## Integration with External Services

### Datadog

```javascript
// Add Datadog agent
const StatsD = require('node-statsd');
const client = new StatsD({
  host: 'datadog-agent',
  port: 8125
});

// Send metrics
client.increment('sync.operations.total');
client.timing('sync.duration', duration);
```

### New Relic

```javascript
// Add New Relic agent
require('newrelic');

// Metrics are automatically collected
```

### CloudWatch

```javascript
// Send metrics to CloudWatch
const AWS = require('aws-sdk');
const cloudwatch = new AWS.CloudWatch();

await cloudwatch.putMetricData({
  Namespace: 'OgettoSync',
  MetricData: [{
    MetricName: 'SyncOperations',
    Value: 1,
    Unit: 'Count'
  }]
}).promise();
```

## Support

For monitoring issues or questions:

- Check logs: `docker-compose logs -f`
- Review Prometheus targets: http://localhost:9090/targets
- Review Grafana dashboards: http://localhost:3001
- Contact: devops@ogetto.com
