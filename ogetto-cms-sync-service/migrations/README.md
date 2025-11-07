# Database Migrations

This directory contains SQL migration scripts for the sync service database schema.

## Migration Naming Convention

Migrations should be named using the following pattern:
`YYYYMMDD_HHMMSS_description.sql`

Example: `20231101_120000_create_sync_metadata_table.sql`

## Migration Structure

Each migration file should contain:
1. A comment describing the migration purpose
2. The SQL statements to apply the migration
3. A rollback section (commented) for reverting the migration

## Running Migrations

Migrations will be executed by the migration runner utility in the scripts directory.

## Migration Files

- `001_create_sync_metadata_table.sql` - Creates the core sync metadata table
- `002_create_indexes.sql` - Creates performance indexes
- `003_create_functions.sql` - Creates database functions for sync operations