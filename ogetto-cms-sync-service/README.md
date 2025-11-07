# Ogetto CMS Sync Service

Content synchronization service between Hygraph CMS and Supabase backend for the Ogetto Law Firm website.

## Overview

This service provides bidirectional synchronization between Hygraph (headless CMS) and Supabase (authentication and private data backend), ensuring data consistency across both platforms.

## Architecture

### Core Components

1. **SyncService** - Main synchronization orchestrator
2. **HygraphClient** - GraphQL client for Hygraph CMS operations
3. **SupabaseClient** - Database client for Supabase operations
4. **ServiceContainer** - Dependency injection container
5. **Error Handling** - Comprehensive error handling with retry logic

### Features Implemented

- ✅ Configuration management with environment variables
- ✅ Dependency injection container
- ✅ Winston-based logging infrastructure
- ✅ Hygraph GraphQL client with rate limiting
- ✅ Supabase database client with connection pooling
- ✅ Error handling with retry logic and circuit breaker
- ✅ Health check endpoints
- ✅ Transaction support for atomic operations

## Installation

```bash
npm install
```

## Configuration

Copy `.env.example` to `.env` and configure:

```bash
cp .env.example .env
```

Required environment variables:
- `HYGRAPH_ENDPOINT` - Hygraph API endpoint
- `HYGRAPH_TOKEN` - Hygraph authentication token
- `SUPABASE_URL` - Supabase project URL
- `SUPABASE_SERVICE_ROLE_KEY` - Supabase service role key
- `DATABASE_URL` - PostgreSQL connection string

## Usage

### Development

```bash
npm run dev
```

### Production

```bash
npm run build
npm start
```

### Database Migrations

```bash
# Run migrations
npm run migrate

# Check migration status
npm run migrate:status

# Rollback last migration
npm run migrate:rollback
```

## API Endpoints

### Health Check

```
GET /health
```

Returns service health status including database and API client connectivity.

### Root

```
GET /
```

Returns service information and initialization status.

## Project Structure

```
src/
├── clients/          # API clients (Hygraph, Supabase)
├── config/           # Configuration management
├── container/        # Dependency injection
├── middleware/       # Express middleware
├── services/         # Business logic services
├── types/            # TypeScript type definitions
└── utils/            # Utility functions
    ├── database.ts   # Database connection management
    ├── errors.ts     # Error handling utilities
    └── logger.ts     # Logging configuration
```

## Sync Operations

The service supports synchronization for:

- Practice Areas
- Team Members
- Insights (Blog Posts)
- Resources
- Job Postings

Each entity type has dedicated sync methods with conflict resolution.

## Error Handling

The service includes:

- **Retry Logic** - Exponential backoff for transient failures
- **Circuit Breaker** - Prevents cascading failures
- **Rate Limiting** - Respects API rate limits
- **Comprehensive Logging** - All operations are logged

## Testing

```bash
# Run tests
npm test

# Run tests in watch mode
npm run test:watch
```

## Development Status

### Completed (Task 4)

- ✅ 4.1 - Sync service foundation with configuration and DI
- ✅ 4.2 - Hygraph API client with GraphQL operations
- ✅ 4.3 - Supabase integration client with transactions

### Next Steps

- Task 5 - Webhook handling system
- Task 6 - Entity-specific synchronization
- Task 7 - Conflict resolution system

## License

MIT
