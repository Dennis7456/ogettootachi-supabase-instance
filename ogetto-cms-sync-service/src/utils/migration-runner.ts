import { readdir, readFile } from 'fs/promises';
import { join, resolve } from 'path';
import { databaseManager } from './database';
import { logger } from './logger';

interface Migration {
  id: string;
  filename: string;
  sql: string;
  appliedAt?: Date;
}

interface MigrationResult {
  success: boolean;
  appliedMigrations: string[];
  errors: Array<{ migration: string; error: string }>;
}

/**
 * Migration runner for database schema changes
 */
export class MigrationRunner {
  private migrationsPath: string;

  constructor(migrationsPath: string = 'migrations') {
    this.migrationsPath = resolve(migrationsPath);
  }

  /**
   * Initialize migration tracking table
   */
  private async initializeMigrationTable(): Promise<void> {
    const sql = `
      CREATE TABLE IF NOT EXISTS schema_migrations (
        id SERIAL PRIMARY KEY,
        migration_id TEXT UNIQUE NOT NULL,
        filename TEXT NOT NULL,
        applied_at TIMESTAMPTZ DEFAULT NOW(),
        checksum TEXT
      );
      
      CREATE INDEX IF NOT EXISTS idx_schema_migrations_migration_id 
      ON schema_migrations(migration_id);
    `;

    try {
      await databaseManager.query(sql);
      logger.info('Migration tracking table initialized');
    } catch (error) {
      logger.error('Failed to initialize migration table:', error);
      throw error;
    }
  }

  /**
   * Get list of applied migrations
   */
  private async getAppliedMigrations(): Promise<Set<string>> {
    try {
      const rows = await databaseManager.query<{ migration_id: string }>(
        'SELECT migration_id FROM schema_migrations ORDER BY applied_at'
      );
      return new Set(rows.map(row => row.migration_id));
    } catch (error) {
      logger.error('Failed to get applied migrations:', error);
      throw error;
    }
  }

  /**
   * Load migration files from directory
   */
  private async loadMigrationFiles(): Promise<Migration[]> {
    try {
      const files = await readdir(this.migrationsPath);
      const migrationFiles = files
        .filter(file => file.endsWith('.sql'))
        .sort(); // Ensure consistent ordering

      const migrations: Migration[] = [];

      for (const filename of migrationFiles) {
        const filePath = join(this.migrationsPath, filename);
        const sql = await readFile(filePath, 'utf-8');
        
        // Extract migration ID from filename (e.g., "001_create_table.sql" -> "001")
        const migrationId = filename.split('_')[0];
        
        migrations.push({
          id: migrationId,
          filename,
          sql
        });
      }

      return migrations;
    } catch (error) {
      logger.error('Failed to load migration files:', error);
      throw error;
    }
  }

  /**
   * Apply a single migration
   */
  private async applyMigration(migration: Migration): Promise<void> {
    try {
      await databaseManager.transaction(async (client) => {
        // Execute migration SQL
        await client.query(migration.sql);
        
        // Record migration as applied
        await client.query(
          'INSERT INTO schema_migrations (migration_id, filename) VALUES ($1, $2)',
          [migration.id, migration.filename]
        );
        
        logger.info(`Applied migration: ${migration.filename}`);
      });
    } catch (error) {
      logger.error(`Failed to apply migration ${migration.filename}:`, error);
      throw error;
    }
  }

  /**
   * Run all pending migrations
   */
  async runMigrations(): Promise<MigrationResult> {
    const result: MigrationResult = {
      success: true,
      appliedMigrations: [],
      errors: []
    };

    try {
      // Initialize migration tracking
      await this.initializeMigrationTable();

      // Load migrations
      const migrations = await this.loadMigrationFiles();
      
      // Get applied migrations (after table is initialized)
      const appliedMigrations = await this.getAppliedMigrations();

      // Filter pending migrations
      const pendingMigrations = migrations.filter(
        migration => !appliedMigrations.has(migration.id)
      );

      if (pendingMigrations.length === 0) {
        logger.info('No pending migrations to apply');
        return result;
      }

      logger.info(`Found ${pendingMigrations.length} pending migrations`);

      // Apply each pending migration
      for (const migration of pendingMigrations) {
        try {
          await this.applyMigration(migration);
          result.appliedMigrations.push(migration.filename);
        } catch (error) {
          result.success = false;
          result.errors.push({
            migration: migration.filename,
            error: error instanceof Error ? error.message : String(error)
          });
          
          // Stop on first error to maintain consistency
          break;
        }
      }

      if (result.success) {
        logger.info(`Successfully applied ${result.appliedMigrations.length} migrations`);
      } else {
        logger.error('Migration failed. Database may be in inconsistent state.');
      }

    } catch (error) {
      result.success = false;
      result.errors.push({
        migration: 'initialization',
        error: error instanceof Error ? error.message : String(error)
      });
    }

    return result;
  }

  /**
   * Get migration status
   */
  async getMigrationStatus(): Promise<{
    appliedMigrations: Migration[];
    pendingMigrations: Migration[];
  }> {
    try {
      // Initialize migration table first
      await this.initializeMigrationTable();
      
      const [migrations, appliedMigrationIds] = await Promise.all([
        this.loadMigrationFiles(),
        this.getAppliedMigrations()
      ]);

      const appliedMigrations = migrations.filter(m => appliedMigrationIds.has(m.id));
      const pendingMigrations = migrations.filter(m => !appliedMigrationIds.has(m.id));

      return { appliedMigrations, pendingMigrations };
    } catch (error) {
      logger.error('Failed to get migration status:', error);
      throw error;
    }
  }

  /**
   * Rollback last migration (use with caution)
   */
  async rollbackLastMigration(): Promise<void> {
    try {
      const lastMigration = await databaseManager.query<{
        migration_id: string;
        filename: string;
      }>(
        'SELECT migration_id, filename FROM schema_migrations ORDER BY applied_at DESC LIMIT 1'
      );

      if (lastMigration.length === 0) {
        logger.info('No migrations to rollback');
        return;
      }

      const migration = lastMigration[0];
      
      // Note: This is a basic implementation. In practice, you'd want to store
      // rollback SQL or have a more sophisticated rollback mechanism
      logger.warn(`Rollback requested for migration: ${migration.filename}`);
      logger.warn('Manual rollback required - check migration file for rollback instructions');
      
      // Remove from migration tracking (but don't auto-rollback schema changes)
      await databaseManager.query(
        'DELETE FROM schema_migrations WHERE migration_id = $1',
        [migration.migration_id]
      );
      
      logger.info(`Removed migration ${migration.filename} from tracking table`);
      
    } catch (error) {
      logger.error('Failed to rollback migration:', error);
      throw error;
    }
  }
}