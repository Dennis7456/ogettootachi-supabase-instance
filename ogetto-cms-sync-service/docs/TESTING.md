# Testing Guide

This guide covers the comprehensive test suite for the Ogetto CMS Sync Service.

## Test Structure

```
src/
├── __tests__/
│   ├── e2e/                    # End-to-end tests
│   │   └── sync-workflow.test.ts
│   ├── performance/            # Performance tests
│   │   └── high-volume.test.ts
│   └── disaster-recovery/      # Disaster recovery tests
│       └── rollback.test.ts
└── services/
    └── __tests__/              # Unit tests
        ├── CacheService.test.ts
        ├── ConflictResolutionService.test.ts
        └── ...
```

## Test Categories

### 1. Unit Tests

Test individual components in isolation.

**Location**: `src/services/__tests__/`

**Run**:
```bash
npm test -- --grep "unit"
```

**Coverage**:
- Service methods
- Utility functions
- Data transformations
- Validation logic

### 2. Integration Tests

Test interactions between components.

**Location**: `src/services/__tests__/*.integration.test.ts`

**Run**:
```bash
npm test -- --grep "integration"
```

**Coverage**:
- API client interactions
- Database operations
- Cache operations
- Queue processing

### 3. End-to-End Tests

Test complete workflows from start to finish.

**Location**: `src/__tests__/e2e/`

**Run**:
```bash
npm test -- --grep "e2e"
```

**Coverage**:
- Practice area sync workflow
- Team member sync workflow
- Insight content sync workflow
- Conflict resolution workflow

### 4. Performance Tests

Test system behavior under load.

**Location**: `src/__tests__/performance/`

**Run**:
```bash
npm test -- --grep "performance"
```

**Coverage**:
- Bulk sync operations
- Concurrent requests
- Queue processing
- Memory usage
- Database connection pool
- Rate limiting
- Webhook processing

### 5. Disaster Recovery Tests

Test recovery from failures.

**Location**: `src/__tests__/disaster-recovery/`

**Run**:
```bash
npm test -- --grep "disaster"
```

**Coverage**:
- Service failure recovery
- Data corruption recovery
- Rollback procedures
- Data consistency validation
- Queue recovery
- Backup and restore

## Running Tests

### All Tests

```bash
npm test
```

### Watch Mode

```bash
npm run test:watch
```

### Specific Test File

```bash
npm test src/__tests__/e2e/sync-workflow.test.ts
```

### Specific Test Suite

```bash
npm test -- --grep "Practice Area Sync"
```

### With Coverage

```bash
npm test -- --coverage
```

## Test Configuration

### Environment Variables

Create `.env.test` file:

```env
# Test Environment Configuration
NODE_ENV=test

# Hygraph Test Configuration
HYGRAPH_API_URL=https://api-region.hygraph.com/v2/test-project/master
HYGRAPH_API_TOKEN=test-token

# Supabase Test Configuration
SUPABASE_URL=https://test-project.supabase.co
SUPABASE_SERVICE_ROLE_KEY=test-key

# Redis Test Configuration
REDIS_URL=redis://localhost:6379/1

# Database Test Configuration
DATABASE_URL=postgresql://user:password@localhost:5432/sync_service_test
```

### Test Database Setup

```bash
# Create test database
createdb sync_service_test

# Run migrations
NODE_ENV=test npm run migrate
```

## Writing Tests

### Unit Test Example

```typescript
import { describe, it, expect } from 'vitest';
import { SyncService } from '../SyncService';

describe('SyncService', () => {
  it('should sync practice area', async () => {
    const service = new SyncService();
    const result = await service.syncPracticeArea('test-id');
    
    expect(result.success).toBe(true);
  });
});
```

### Integration Test Example

```typescript
import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { HygraphClient } from '../../clients/HygraphClient';
import { SupabaseClient } from '../../clients/SupabaseClient';

describe('Hygraph-Supabase Integration', () => {
  let hygraphClient: HygraphClient;
  let supabaseClient: SupabaseClient;

  beforeAll(async () => {
    hygraphClient = new HygraphClient();
    supabaseClient = new SupabaseClient();
  });

  afterAll(async () => {
    // Cleanup
  });

  it('should sync data between systems', async () => {
    // Test implementation
  });
});
```

### E2E Test Example

```typescript
import { describe, it, expect, beforeAll, afterAll } from 'vitest';

describe('Complete Sync Workflow', () => {
  beforeAll(async () => {
    // Setup test environment
  });

  afterAll(async () => {
    // Cleanup test data
  });

  it('should complete full sync workflow', async () => {
    // 1. Create in Hygraph
    // 2. Trigger sync
    // 3. Verify in Supabase
    // 4. Update in Hygraph
    // 5. Verify update in Supabase
  });
});
```

## Test Best Practices

### 1. Isolation

- Each test should be independent
- Use `beforeEach` and `afterEach` for setup/cleanup
- Don't rely on test execution order

### 2. Cleanup

- Always cleanup test data in `afterAll` or `afterEach`
- Use try-catch to ensure cleanup runs even on failure
- Track created resources for cleanup

### 3. Assertions

- Use descriptive assertion messages
- Test both success and failure cases
- Verify side effects

### 4. Timeouts

- Set appropriate timeouts for async operations
- Use longer timeouts for E2E and performance tests
- Default: 5000ms, E2E: 30000ms, Performance: 60000ms+

### 5. Mocking

- Mock external services when appropriate
- Use real services for integration tests
- Document what is mocked and why

### 6. Test Data

- Use unique identifiers (timestamps, UUIDs)
- Avoid hardcoded test data
- Clean up test data after tests

## Continuous Integration

### GitHub Actions

Tests run automatically on:
- Pull requests
- Pushes to main/staging branches

### CI Configuration

```yaml
# .github/workflows/test.yml
name: Tests

on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    
    services:
      postgres:
        image: postgres:15
        env:
          POSTGRES_PASSWORD: postgres
        options: >-
          --health-cmd pg_isready
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
      
      redis:
        image: redis:7
        options: >-
          --health-cmd "redis-cli ping"
          --health-interval 10s
          --health-timeout 5s
          --health-retries 5
    
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: '18'
      
      - run: npm ci
      - run: npm run migrate
      - run: npm test
      - run: npm run test:coverage
```

## Performance Benchmarks

### Target Metrics

- **Sync Operation**: < 500ms average
- **Bulk Sync (100 items)**: < 60s total
- **Queue Processing**: > 10 items/second
- **API Response Time**: < 200ms p95
- **Memory Usage**: < 512MB under normal load
- **Database Queries**: < 100ms p95

### Running Benchmarks

```bash
npm test -- --grep "performance"
```

### Analyzing Results

```bash
# Generate performance report
npm test -- --grep "performance" --reporter=json > perf-report.json

# View results
cat perf-report.json | jq '.testResults[] | {name: .name, duration: .duration}'
```

## Troubleshooting

### Tests Failing Locally

1. Check environment variables in `.env.test`
2. Verify test database is running
3. Ensure Redis is running
4. Check for port conflicts

### Tests Passing Locally but Failing in CI

1. Check CI environment variables
2. Verify service dependencies are configured
3. Check for timing issues (increase timeouts)
4. Review CI logs for specific errors

### Flaky Tests

1. Identify timing dependencies
2. Add appropriate waits/retries
3. Check for race conditions
4. Ensure proper cleanup between tests

### Memory Issues

1. Check for memory leaks in tests
2. Reduce concurrent test execution
3. Increase Node.js memory limit:
   ```bash
   NODE_OPTIONS=--max-old-space-size=4096 npm test
   ```

## Test Coverage

### Viewing Coverage

```bash
npm test -- --coverage
```

### Coverage Reports

- **Terminal**: Summary in console
- **HTML**: `coverage/index.html`
- **LCOV**: `coverage/lcov.info`

### Coverage Targets

- **Statements**: > 80%
- **Branches**: > 75%
- **Functions**: > 80%
- **Lines**: > 80%

### Excluding from Coverage

```typescript
/* istanbul ignore next */
function debugOnly() {
  // This won't be counted in coverage
}
```

## Support

For testing issues or questions:

- Review test logs
- Check test documentation
- Contact: dev@ogetto.com
