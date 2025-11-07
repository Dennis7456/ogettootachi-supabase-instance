#!/usr/bin/env tsx

import { config } from 'dotenv';
import { resolve } from 'path';
import { databaseManager } from '../src/utils/database';
import { MigrationRunner } from '../src/utils/migration-runner';
import { logger } from '../src/utils/logger';

// Load environment variables
config({ path: resolve(__dirname, '../.env') });

async function runMigrations() {
  try {
    // Initialize database connection
    await databaseManager.initialize({
      supabaseUrl: process.env.SUPABASE_URL!,
      supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
      postgresUrl: process.env.DATABASE_URL,
      maxConnections: 5
    });

    // Create migration runner
    const migrationRunner = new MigrationRunner(
      resolve(__dirname, '../migrations')
    );

    // Check current status
    const status = await migrationRunner.getMigrationStatus();
    
    logger.info(`Applied migrations: ${status.appliedMigrations.length}`);
    logger.info(`Pending migrations: ${status.pendingMigrations.length}`);

    if (status.pendingMigrations.length > 0) {
      logger.info('Pending migrations:');
      status.pendingMigrations.forEach(m => {
        logger.info(`  - ${m.filename}`);
      });
    }

    // Run migrations
    const result = await migrationRunner.runMigrations();

    if (result.success) {
      logger.info('✅ All migrations completed successfully');
      if (result.appliedMigrations.length > 0) {
        logger.info('Applied migrations:');
        result.appliedMigrations.forEach(filename => {
          logger.info(`  ✓ ${filename}`);
        });
      }
    } else {
      logger.error('❌ Migration failed');
      result.errors.forEach(error => {
        logger.error(`  ${error.migration}: ${error.error}`);
      });
      process.exit(1);
    }

  } catch (error) {
    logger.error('Failed to run migrations:', error);
    process.exit(1);
  } finally {
    await databaseManager.close();
  }
}

// Handle command line arguments
const command = process.argv[2];

switch (command) {
  case 'status':
    (async () => {
      try {
        await databaseManager.initialize({
          supabaseUrl: process.env.SUPABASE_URL!,
          supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
          postgresUrl: process.env.DATABASE_URL,
        });

        const migrationRunner = new MigrationRunner(
          resolve(__dirname, '../migrations')
        );
        
        const status = await migrationRunner.getMigrationStatus();
        
        console.log('\n📊 Migration Status:');
        console.log(`Applied: ${status.appliedMigrations.length}`);
        console.log(`Pending: ${status.pendingMigrations.length}`);
        
        if (status.appliedMigrations.length > 0) {
          console.log('\n✅ Applied migrations:');
          status.appliedMigrations.forEach(m => {
            console.log(`  ${m.filename}`);
          });
        }
        
        if (status.pendingMigrations.length > 0) {
          console.log('\n⏳ Pending migrations:');
          status.pendingMigrations.forEach(m => {
            console.log(`  ${m.filename}`);
          });
        }
        
      } catch (error) {
        logger.error('Failed to get migration status:', error);
        process.exit(1);
      } finally {
        await databaseManager.close();
      }
    })();
    break;

  case 'rollback':
    (async () => {
      try {
        await databaseManager.initialize({
          supabaseUrl: process.env.SUPABASE_URL!,
          supabaseServiceKey: process.env.SUPABASE_SERVICE_ROLE_KEY!,
          postgresUrl: process.env.DATABASE_URL,
        });

        const migrationRunner = new MigrationRunner(
          resolve(__dirname, '../migrations')
        );
        
        await migrationRunner.rollbackLastMigration();
        logger.info('✅ Rollback completed');
        
      } catch (error) {
        logger.error('Failed to rollback migration:', error);
        process.exit(1);
      } finally {
        await databaseManager.close();
      }
    })();
    break;

  default:
    runMigrations();
}