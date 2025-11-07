# Data Migration Guide

This guide explains how to migrate existing data from Supabase to Hygraph CMS and establish synchronization between the two systems.

## Overview

The migration process consists of three main steps:

1. **Data Migration**: Migrate existing data from Supabase to Hygraph
2. **Mapping Establishment**: Create reference mappings between systems
3. **Validation**: Verify data integrity and consistency

## Prerequisites

Before starting the migration:

1. Ensure both Hygraph and Supabase are properly configured
2. Verify environment variables are set correctly (`.env` file)
3. Run database migrations: `npm run migrate`
4. Ensure the sync service is not running during migration

## Migration Scripts

### 1. Migrate Data to Hygraph

Migrates existing data from Supabase to Hygraph CMS.

```bash
# Dry run (preview without making changes)
npm run migrate:to-hygraph -- --dry-run

# Migrate all entities
npm run migrate:to-hygraph

# Migrate specific entity type
npm run migrate:to-hygraph -- --entity practice_area
npm run migrate:to-hygraph -- --entity team_member

# Force migration (overwrite existing data)
npm run migrate:to-hygraph -- --force

# Custom batch size
npm run migrate:to-hygraph -- --batch-size 5
```

**Options:**
- `--entity <type>`: Migrate specific entity type (practice_area, team_member)
- `--dry-run`: Preview migration without making changes
- `--force`: Force migration even if data exists in Hygraph
- `--batch-size <n>`: Number of records to process per batch (default: 10)

**What it does:**
- Fetches all records from Supabase
- Creates corresponding records in Hygraph
- Updates Supabase records with `hygraph_id`
- Creates sync metadata entries
- Validates each migration step

### 2. Establish Sync Mappings

Creates reference mappings between existing Hygraph and Supabase records.

```bash
# Dry run (preview without making changes)
npm run sync:establish-mappings -- --dry-run

# Establish mappings for all entities
npm run sync:establish-mappings

# Establish mappings for specific entity
npm run sync:establish-mappings -- --entity practice_area
npm run sync:establish-mappings -- --entity team_member

# Match by specific field
npm run sync:establish-mappings -- --match-by slug
npm run sync:establish-mappings -- --match-by email
npm run sync:establish-mappings -- --match-by name
```

**Options:**
- `--entity <type>`: Establish mappings for specific entity type
- `--dry-run`: Preview mappings without creating them
- `--match-by <field>`: Field to use for matching (email, slug, name, supabaseId)

**What it does:**
- Fetches records from both systems
- Matches records based on specified field
- Creates sync metadata entries
- Updates cross-references in both systems
- Reports unmatched records

### 3. Validate Data Integrity

Validates data integrity between Hygraph and Supabase.

```bash
# Validate all entities
npm run validate:integrity

# Validate specific entity
npm run validate:integrity -- --entity practice_area
npm run validate:integrity -- --entity team_member

# Validate and fix issues automatically
npm run validate:integrity -- --fix

# Save validation report to file
npm run validate:integrity -- --report validation-report.json
```

**Options:**
- `--entity <type>`: Validate specific entity type
- `--fix`: Attempt to fix issues automatically
- `--report <file>`: Save validation report to file

**What it checks:**
- Orphaned Hygraph records (no Supabase mapping)
- Orphaned Supabase records (no Hygraph mapping)
- Broken mappings (references to non-existent records)
- Missing sync metadata
- Data inconsistencies (name, email, slug mismatches)

**Issue Severity Levels:**
- **Critical**: Broken references, email mismatches
- **High**: Orphaned records
- **Medium**: Missing metadata, data mismatches
- **Low**: Minor inconsistencies

## Migration Workflow

### Scenario 1: Fresh Migration (No Existing Hygraph Data)

```bash
# Step 1: Preview migration
npm run migrate:to-hygraph -- --dry-run

# Step 2: Run migration
npm run migrate:to-hygraph

# Step 3: Validate
npm run validate:integrity
```

### Scenario 2: Existing Data in Both Systems

```bash
# Step 1: Preview mappings
npm run sync:establish-mappings -- --dry-run

# Step 2: Establish mappings
npm run sync:establish-mappings

# Step 3: Validate
npm run validate:integrity

# Step 4: Fix any issues
npm run validate:integrity -- --fix
```

### Scenario 3: Partial Migration

```bash
# Migrate practice areas only
npm run migrate:to-hygraph -- --entity practice_area

# Establish mappings for team members
npm run sync:establish-mappings -- --entity team_member --match-by email

# Validate both
npm run validate:integrity
```

## Common Issues and Solutions

### Issue: Duplicate Records

**Problem**: Records exist in both systems with different IDs

**Solution**:
```bash
# Use establish-mappings to link existing records
npm run sync:establish-mappings -- --match-by slug
```

### Issue: Orphaned Records

**Problem**: Records in one system have no corresponding record in the other

**Solution**:
```bash
# Validate to identify orphaned records
npm run validate:integrity -- --report orphaned.json

# Review the report and decide:
# Option 1: Migrate missing records
npm run migrate:to-hygraph -- --entity practice_area

# Option 2: Manually create records in the other system
```

### Issue: Data Mismatches

**Problem**: Same record has different data in each system

**Solution**:
```bash
# Identify mismatches
npm run validate:integrity -- --report mismatches.json

# Review the report and manually resolve conflicts
# Then re-run validation
npm run validate:integrity
```

### Issue: Broken References

**Problem**: Records reference non-existent IDs

**Solution**:
```bash
# Automatically fix broken references
npm run validate:integrity -- --fix
```

## Best Practices

1. **Always run dry-run first**: Preview changes before executing
2. **Backup your data**: Create database backups before migration
3. **Migrate in stages**: Start with one entity type, validate, then proceed
4. **Monitor logs**: Check logs for errors and warnings
5. **Validate frequently**: Run validation after each migration step
6. **Fix issues promptly**: Address critical issues before proceeding

## Post-Migration Steps

After successful migration:

1. **Start the sync service**: `npm run dev` or `npm start`
2. **Test webhooks**: Verify real-time sync is working
3. **Monitor sync status**: Check the admin dashboard
4. **Run periodic validation**: Schedule regular integrity checks

## Rollback Procedure

If migration fails or causes issues:

1. **Stop the sync service**
2. **Restore database backup**
3. **Clear sync metadata**:
   ```sql
   DELETE FROM sync_metadata WHERE entity_type = 'practice_area';
   ```
4. **Clear Hygraph data** (if needed):
   - Use Hygraph UI to delete migrated content
   - Or use GraphQL mutations to delete records

## Monitoring and Logging

All migration scripts log to:
- Console (stdout/stderr)
- Log files (if configured in Winston)

Log levels:
- `info`: Normal operation
- `warn`: Non-critical issues
- `error`: Critical failures

## Support

For issues or questions:
1. Check the validation report for specific errors
2. Review the logs for detailed error messages
3. Consult the main README.md for configuration help
4. Contact the development team

## Example: Complete Migration

```bash
# 1. Backup databases
pg_dump $DATABASE_URL > backup.sql

# 2. Preview migration
npm run migrate:to-hygraph -- --dry-run

# 3. Migrate practice areas
npm run migrate:to-hygraph -- --entity practice_area

# 4. Validate practice areas
npm run validate:integrity -- --entity practice_area

# 5. Migrate team members
npm run migrate:to-hygraph -- --entity team_member

# 6. Validate team members
npm run validate:integrity -- --entity team_member

# 7. Final validation
npm run validate:integrity -- --report final-validation.json

# 8. Fix any issues
npm run validate:integrity -- --fix

# 9. Start sync service
npm run dev
```

## Troubleshooting

### Rate Limiting

If you encounter rate limiting errors:
```bash
# Reduce batch size
npm run migrate:to-hygraph -- --batch-size 5
```

### Authentication Errors

Verify environment variables:
```bash
# Check .env file
cat .env | grep HYGRAPH
cat .env | grep SUPABASE
```

### Network Errors

Check connectivity:
```bash
# Test Hygraph connection
curl -X POST $HYGRAPH_ENDPOINT \
  -H "Authorization: Bearer $HYGRAPH_TOKEN" \
  -d '{"query": "{ __typename }"}'

# Test Supabase connection
curl $SUPABASE_URL/rest/v1/ \
  -H "apikey: $SUPABASE_ANON_KEY"
```

## Advanced Usage

### Custom Migration Logic

For custom migration requirements, you can:

1. Copy and modify the migration scripts
2. Add custom transformation logic
3. Implement entity-specific validation rules

### Scheduled Migrations

For ongoing migrations, set up a cron job:

```bash
# Add to crontab
0 2 * * * cd /path/to/sync-service && npm run migrate:to-hygraph >> migration.log 2>&1
```

### CI/CD Integration

Include migration in deployment pipeline:

```yaml
# .github/workflows/deploy.yml
- name: Run migrations
  run: |
    npm run migrate
    npm run migrate:to-hygraph
    npm run validate:integrity
```
