#!/usr/bin/env ts-node

/**
 * Data Migration Script: Supabase to Hygraph
 * 
 * This script migrates existing data from Supabase to Hygraph CMS and establishes
 * reference mappings between the two systems.
 * 
 * Usage:
 *   npm run migrate:to-hygraph [options]
 * 
 * Options:
 *   --entity <type>     Migrate specific entity type (practice_area, team_member, etc.)
 *   --dry-run           Preview migration without making changes
 *   --force             Force migration even if data exists in Hygraph
 *   --batch-size <n>    Number of records to process per batch (default: 10)
 */

import { Command } from 'commander';
import { logger } from '../src/utils/logger';
import { supabaseClient } from '../src/clients/SupabaseClient';
import { hygraphClient } from '../src/clients/HygraphClient';
import { EntityType, SyncStatus } from '../src/types';

interface MigrationOptions {
  entity?: string;
  dryRun: boolean;
  force: boolean;
  batchSize: number;
}

interface MigrationResult {
  entityType: EntityType;
  total: number;
  migrated: number;
  skipped: number;
  failed: number;
  errors: Array<{ id: string; error: string }>;
}

class DataMigrator {
  private results: MigrationResult[] = [];

  /**
   * Migrate practice areas from Supabase to Hygraph
   */
  async migratePracticeAreas(options: MigrationOptions): Promise<MigrationResult> {
    logger.info('Starting practice areas migration...');

    const result: MigrationResult = {
      entityType: EntityType.PRACTICE_AREA,
      total: 0,
      migrated: 0,
      skipped: 0,
      failed: 0,
      errors: []
    };

    try {
      // Fetch all practice areas from Supabase
      const practiceAreas = await supabaseClient.listPracticeAreas();
      result.total = practiceAreas.length;

      logger.info(`Found ${result.total} practice areas in Supabase`);

      // Process in batches
      for (let i = 0; i < practiceAreas.length; i += options.batchSize) {
        const batch = practiceAreas.slice(i, i + options.batchSize);

        for (const area of batch) {
          try {
            // Check if already migrated
            const existingMapping = await supabaseClient.getSyncMetadata(
              area.hygraph_id || area.id,
              EntityType.PRACTICE_AREA
            );

            if (existingMapping && !options.force) {
              logger.info(`Practice area ${area.name} already migrated, skipping`);
              result.skipped++;
              continue;
            }

            // Check if practice area has hygraph_id (already synced)
            if (area.hygraph_id && !options.force) {
              logger.info(`Practice area ${area.name} has hygraph_id, verifying...`);
              
              try {
                await hygraphClient.getPracticeArea(area.hygraph_id);
                result.skipped++;
                continue;
              } catch (error) {
                logger.warn(`Hygraph record not found for ${area.name}, will recreate`);
              }
            }

            if (options.dryRun) {
              logger.info(`[DRY RUN] Would migrate practice area: ${area.name}`);
              result.migrated++;
              continue;
            }

            // Create in Hygraph
            const hygraphData = {
              name: area.name,
              slug: area.slug,
              description: area.description || '',
              shortDescription: area.short_description || '',
              featured: area.featured || false,
              displayOrder: area.display_order || 0,
              supabaseId: area.id
            };

            const hygraphArea = await hygraphClient.createPracticeArea(hygraphData);

            // Update Supabase with hygraph_id if not set
            if (!area.hygraph_id) {
              await supabaseClient.updatePracticeArea(area.id, {
                hygraph_id: hygraphArea.id
              });
            }

            // Create or update sync metadata
            if (existingMapping) {
              await supabaseClient.updateSyncMetadata(
                hygraphArea.id,
                EntityType.PRACTICE_AREA,
                {
                  supabaseId: area.id,
                  syncStatus: SyncStatus.SYNCED
                }
              );
            } else {
              await supabaseClient.createSyncMetadata({
                hygraphId: hygraphArea.id,
                supabaseId: area.id,
                entityType: EntityType.PRACTICE_AREA,
                syncStatus: SyncStatus.SYNCED
              });
            }

            logger.info(`✓ Migrated practice area: ${area.name} (${hygraphArea.id})`);
            result.migrated++;

            // Small delay to avoid rate limiting
            await this.delay(100);

          } catch (error: any) {
            logger.error(`Failed to migrate practice area ${area.name}:`, error);
            result.failed++;
            result.errors.push({
              id: area.id,
              error: error.message
            });
          }
        }
      }

    } catch (error: any) {
      logger.error('Practice areas migration failed:', error);
      throw error;
    }

    return result;
  }

  /**
   * Migrate team members from Supabase to Hygraph
   */
  async migrateTeamMembers(options: MigrationOptions): Promise<MigrationResult> {
    logger.info('Starting team members migration...');

    const result: MigrationResult = {
      entityType: EntityType.TEAM_MEMBER,
      total: 0,
      migrated: 0,
      skipped: 0,
      failed: 0,
      errors: []
    };

    try {
      // Fetch all team members from Supabase
      const teamMembers = await supabaseClient.listTeamMembers();
      result.total = teamMembers.length;

      logger.info(`Found ${result.total} team members in Supabase`);

      // Process in batches
      for (let i = 0; i < teamMembers.length; i += options.batchSize) {
        const batch = teamMembers.slice(i, i + options.batchSize);

        for (const member of batch) {
          try {
            // Check if already migrated
            const existingMapping = await supabaseClient.getSyncMetadata(
              member.hygraph_id || member.id,
              EntityType.TEAM_MEMBER
            );

            if (existingMapping && !options.force) {
              logger.info(`Team member ${member.first_name} ${member.last_name} already migrated, skipping`);
              result.skipped++;
              continue;
            }

            // Check if team member has hygraph_id (already synced)
            if (member.hygraph_id && !options.force) {
              logger.info(`Team member ${member.first_name} ${member.last_name} has hygraph_id, verifying...`);
              
              try {
                await hygraphClient.getTeamMember(member.hygraph_id);
                result.skipped++;
                continue;
              } catch (error) {
                logger.warn(`Hygraph record not found for ${member.first_name} ${member.last_name}, will recreate`);
              }
            }

            if (options.dryRun) {
              logger.info(`[DRY RUN] Would migrate team member: ${member.first_name} ${member.last_name}`);
              result.migrated++;
              continue;
            }

            // Create in Hygraph
            const hygraphData = {
              email: member.email,
              firstName: member.first_name,
              lastName: member.last_name,
              title: member.title || '',
              bio: member.bio || '',
              displayOrder: member.display_order || 0,
              featured: member.featured || false,
              supabaseUserId: member.user_id || null
            };

            const hygraphMember = await hygraphClient.createTeamMember(hygraphData);

            // Update Supabase with hygraph_id if not set
            if (!member.hygraph_id) {
              await supabaseClient.updateTeamMember(member.id, {
                hygraph_id: hygraphMember.id
              });
            }

            // Create or update sync metadata
            if (existingMapping) {
              await supabaseClient.updateSyncMetadata(
                hygraphMember.id,
                EntityType.TEAM_MEMBER,
                {
                  supabaseId: member.id,
                  syncStatus: SyncStatus.SYNCED
                }
              );
            } else {
              await supabaseClient.createSyncMetadata({
                hygraphId: hygraphMember.id,
                supabaseId: member.id,
                entityType: EntityType.TEAM_MEMBER,
                syncStatus: SyncStatus.SYNCED
              });
            }

            logger.info(`✓ Migrated team member: ${member.first_name} ${member.last_name} (${hygraphMember.id})`);
            result.migrated++;

            // Small delay to avoid rate limiting
            await this.delay(100);

          } catch (error: any) {
            logger.error(`Failed to migrate team member ${member.first_name} ${member.last_name}:`, error);
            result.failed++;
            result.errors.push({
              id: member.id,
              error: error.message
            });
          }
        }
      }

    } catch (error: any) {
      logger.error('Team members migration failed:', error);
      throw error;
    }

    return result;
  }

  /**
   * Validate migration results
   */
  async validateMigration(entityType: EntityType): Promise<{
    valid: boolean;
    issues: string[];
  }> {
    logger.info(`Validating ${entityType} migration...`);

    const issues: string[] = [];

    try {
      // Get all sync metadata for entity type
      const metadata = await supabaseClient.listSyncMetadata(entityType);

      for (const meta of metadata) {
        // Verify Hygraph record exists
        try {
          await hygraphClient.getEntity(entityType, meta.hygraph_id);
        } catch (error) {
          issues.push(`Hygraph record not found for ${meta.hygraph_id}`);
        }

        // Verify Supabase record exists
        if (meta.supabase_id) {
          let exists = false;

          switch (entityType) {
            case EntityType.PRACTICE_AREA:
              exists = !!(await supabaseClient.getPracticeArea(meta.supabase_id));
              break;
            case EntityType.TEAM_MEMBER:
              exists = !!(await supabaseClient.getTeamMember(meta.supabase_id));
              break;
          }

          if (!exists) {
            issues.push(`Supabase record not found for ${meta.supabase_id}`);
          }
        }
      }

      // Check for unmapped records in Supabase
      let supabaseRecords: any[] = [];

      switch (entityType) {
        case EntityType.PRACTICE_AREA:
          supabaseRecords = await supabaseClient.listPracticeAreas();
          break;
        case EntityType.TEAM_MEMBER:
          supabaseRecords = await supabaseClient.listTeamMembers();
          break;
      }

      for (const record of supabaseRecords) {
        if (!record.hygraph_id) {
          issues.push(`Supabase record ${record.id} has no hygraph_id`);
        }
      }

    } catch (error: any) {
      logger.error('Validation failed:', error);
      issues.push(`Validation error: ${error.message}`);
    }

    return {
      valid: issues.length === 0,
      issues
    };
  }

  /**
   * Run full migration
   */
  async migrate(options: MigrationOptions): Promise<void> {
    logger.info('=== Starting Data Migration ===');
    logger.info(`Options: ${JSON.stringify(options, null, 2)}`);

    const startTime = Date.now();

    try {
      // Determine which entities to migrate
      const entitiesToMigrate: EntityType[] = options.entity
        ? [options.entity as EntityType]
        : [EntityType.PRACTICE_AREA, EntityType.TEAM_MEMBER];

      // Migrate each entity type
      for (const entityType of entitiesToMigrate) {
        logger.info(`\n--- Migrating ${entityType} ---`);

        let result: MigrationResult;

        switch (entityType) {
          case EntityType.PRACTICE_AREA:
            result = await this.migratePracticeAreas(options);
            break;
          case EntityType.TEAM_MEMBER:
            result = await this.migrateTeamMembers(options);
            break;
          default:
            logger.warn(`Migration not implemented for ${entityType}`);
            continue;
        }

        this.results.push(result);

        // Print result summary
        logger.info(`\n${entityType} Migration Summary:`);
        logger.info(`  Total: ${result.total}`);
        logger.info(`  Migrated: ${result.migrated}`);
        logger.info(`  Skipped: ${result.skipped}`);
        logger.info(`  Failed: ${result.failed}`);

        if (result.errors.length > 0) {
          logger.error(`  Errors:`);
          result.errors.forEach(err => {
            logger.error(`    - ${err.id}: ${err.error}`);
          });
        }

        // Validate migration if not dry run
        if (!options.dryRun && result.migrated > 0) {
          logger.info(`\nValidating ${entityType} migration...`);
          const validation = await this.validateMigration(entityType);

          if (validation.valid) {
            logger.info(`✓ ${entityType} migration validated successfully`);
          } else {
            logger.error(`✗ ${entityType} migration validation failed:`);
            validation.issues.forEach(issue => {
              logger.error(`  - ${issue}`);
            });
          }
        }
      }

      const duration = ((Date.now() - startTime) / 1000).toFixed(2);

      logger.info('\n=== Migration Complete ===');
      logger.info(`Duration: ${duration}s`);

      // Print overall summary
      const totalMigrated = this.results.reduce((sum, r) => sum + r.migrated, 0);
      const totalFailed = this.results.reduce((sum, r) => sum + r.failed, 0);
      const totalSkipped = this.results.reduce((sum, r) => sum + r.skipped, 0);

      logger.info(`\nOverall Summary:`);
      logger.info(`  Total Migrated: ${totalMigrated}`);
      logger.info(`  Total Skipped: ${totalSkipped}`);
      logger.info(`  Total Failed: ${totalFailed}`);

      if (options.dryRun) {
        logger.info('\n[DRY RUN] No changes were made');
      }

      // Exit with error code if any migrations failed
      if (totalFailed > 0) {
        process.exit(1);
      }

    } catch (error: any) {
      logger.error('Migration failed:', error);
      process.exit(1);
    }
  }

  /**
   * Utility: delay execution
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

// CLI setup
const program = new Command();

program
  .name('migrate-to-hygraph')
  .description('Migrate existing data from Supabase to Hygraph CMS')
  .option('--entity <type>', 'Migrate specific entity type (practice_area, team_member)')
  .option('--dry-run', 'Preview migration without making changes', false)
  .option('--force', 'Force migration even if data exists in Hygraph', false)
  .option('--batch-size <n>', 'Number of records to process per batch', '10')
  .action(async (options) => {
    const migrator = new DataMigrator();

    const migrationOptions: MigrationOptions = {
      entity: options.entity,
      dryRun: options.dryRun,
      force: options.force,
      batchSize: parseInt(options.batchSize, 10)
    };

    await migrator.migrate(migrationOptions);
  });

program.parse(process.argv);
