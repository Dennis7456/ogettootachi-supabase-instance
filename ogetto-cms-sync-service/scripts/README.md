# Scripts Directory

This directory contains utility scripts for managing the sync service.

## Available Scripts

### Database Management
- `migrate.ts` - Database migration runner
- `seed.ts` - Database seeding utility
- `backup.ts` - Database backup utility

### Development Tools
- `dev-setup.ts` - Development environment setup
- `test-data.ts` - Generate test data for development

### Deployment
- `deploy.ts` - Deployment automation script
- `health-check.ts` - Service health verification

### Monitoring
- `sync-status.ts` - Check synchronization status
- `cleanup.ts` - Clean up old logs and temporary data

## Usage

Run scripts using tsx:
```bash
npx tsx scripts/migrate.ts
npx tsx scripts/seed.ts
```

Or after building:
```bash
node dist/scripts/migrate.js
```