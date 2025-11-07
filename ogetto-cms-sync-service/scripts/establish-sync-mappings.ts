#!/usr/bin/env ts-node

/**
 * Establish Sync Mappings Script
 * 
 * This script establishes reference mappings between Hygraph and Supabase
 * for existing data that may have been created independently in both systems.
 * 
 * Usage:
 *   npm run sync:establish-mappings [options]
 * 
 * Options:
 *   --entity <type>     Establish mappings for specific entity type
 *   --dry-run           Preview mappings without creating them
 *   --match-by <field>  Field to use for matching (email, slug, name)
 */

import { Command } from 'commander';
import { logger } from '../src/utils/logger';
import { supabaseClient } from '../src/clients/SupabaseClient';
import { hygraphClient } from '../src/clients/HygraphClient';
import { EntityType, SyncStatus } from '../src/types';

interface MappingOptions {
  entity?: string;
  dryRun: boolean;
  matchBy: string;
}

interface MappingResult {
  entityType: EntityType;
  totalHygraph: number;
  totalSupabase: number;
  matched: number;
  unmatched: number;
  created: number;
  errors: Array<{ id: string; error: string }>;
}

class SyncMappingEstablisher {
  /**
   * Establish practice area mappings
   */
  async establishPracticeAreaMappings(options: MappingOptions): Promise<MappingResult> {
    logger.info('Establishing practice area mappings...');

    const result: MappingResult = {
      entityType: EntityType.PRACTICE_AREA,
      totalHygraph: 0,
      totalSupabase: 0,
      matched: 0,
      unmatched: 0,
      created: 0,
      errors: []
    };

    try {
      // Fetch all practice areas from both systems
      const hygraphAreas = await hygraphClient.listPracticeAreas();
      const supabaseAreas = await supabaseClient.listPracticeAreas();

      result.totalHygraph = hygraphAreas.length;
      result.totalSupabase = supabaseAreas.length;

      logger.info(`Found ${result.totalHygraph} practice areas in Hygraph`);
      logger.info(`Found ${result.totalSupabase} practice areas in Supabase`);

      // Match by specified field
      for (const hygraphArea of hygraphAreas) {
        try {
          // Check if mapping already exists
          const existingMapping = await supabaseClient.getSyncMetadata(
            hygraphArea.id,
            EntityType.PRACTICE_AREA
          );

          if (existingMapping && existingMapping.supabase_id) {
            logger.info(`Mapping already exists for ${hygraphArea.name}`);
            result.matched++;
            continue;
          }

          // Find matching Supabase record
          let matchedSupabaseArea = null;

          switch (options.matchBy) {
            case 'slug':
              matchedSupabaseArea = supabaseAreas.find(
                sa => sa.slug === hygraphArea.slug
              );
              break;
            case 'name':
              matchedSupabaseArea = supabaseAreas.find(
                sa => sa.name.toLowerCase() === hygraphArea.name.toLowerCase()
              );
              break;
            case 'supabaseId':
              if (hygraphArea.supabaseId) {
                matchedSupabaseArea = supabaseAreas.find(
                  sa => sa.id === hygraphArea.supabaseId
                );
              }
              break;
            default:
              // Try slug first, then name
              matchedSupabaseArea = supabaseAreas.find(
                sa => sa.slug === hygraphArea.slug || 
                      sa.name.toLowerCase() === hygraphArea.name.toLowerCase()
              );
          }

          if (matchedSupabaseArea) {
            logger.info(`✓ Matched: ${hygraphArea.name} → ${matchedSupabaseArea.name}`);
            result.matched++;

            if (options.dryRun) {
              logger.info(`[DRY RUN] Would create mapping for ${hygraphArea.name}`);
              continue;
            }

            // Create or update sync metadata
            if (existingMapping) {
              await supabaseClient.updateSyncMetadata(
                hygraphArea.id,
                EntityType.PRACTICE_AREA,
                {
                  supabaseId: matchedSupabaseArea.id,
                  syncStatus: SyncStatus.SYNCED
                }
              );
            } else {
              await supabaseClient.createSyncMetadata({
                hygraphId: hygraphArea.id,
                supabaseId: matchedSupabaseArea.id,
                entityType: EntityType.PRACTICE_AREA,
                syncStatus: SyncStatus.SYNCED
              });
            }

            // Update Supabase record with hygraph_id
            if (!matchedSupabaseArea.hygraph_id) {
              await supabaseClient.updatePracticeArea(matchedSupabaseArea.id, {
                hygraph_id: hygraphArea.id
              });
            }

            // Update Hygraph record with supabaseId
            if (!hygraphArea.supabaseId) {
              await hygraphClient.updatePracticeArea(hygraphArea.id, {
                supabaseId: matchedSupabaseArea.id
              });
            }

            result.created++;

          } else {
            logger.warn(`✗ No match found for Hygraph practice area: ${hygraphArea.name}`);
            result.unmatched++;
          }

        } catch (error: any) {
          logger.error(`Failed to establish mapping for ${hygraphArea.name}:`, error);
          result.errors.push({
            id: hygraphArea.id,
            error: error.message
          });
        }
      }

      // Check for unmatched Supabase records
      for (const supabaseArea of supabaseAreas) {
        if (!supabaseArea.hygraph_id) {
          logger.warn(`Supabase practice area has no Hygraph mapping: ${supabaseArea.name}`);
        }
      }

    } catch (error: any) {
      logger.error('Failed to establish practice area mappings:', error);
      throw error;
    }

    return result;
  }

  /**
   * Establish team member mappings
   */
  async establishTeamMemberMappings(options: MappingOptions): Promise<MappingResult> {
    logger.info('Establishing team member mappings...');

    const result: MappingResult = {
      entityType: EntityType.TEAM_MEMBER,
      totalHygraph: 0,
      totalSupabase: 0,
      matched: 0,
      unmatched: 0,
      created: 0,
      errors: []
    };

    try {
      // Fetch all team members from both systems
      const hygraphMembers = await hygraphClient.listTeamMembers();
      const supabaseMembers = await supabaseClient.listTeamMembers();

      result.totalHygraph = hygraphMembers.length;
      result.totalSupabase = supabaseMembers.length;

      logger.info(`Found ${result.totalHygraph} team members in Hygraph`);
      logger.info(`Found ${result.totalSupabase} team members in Supabase`);

      // Match by email (primary key for team members)
      for (const hygraphMember of hygraphMembers) {
        try {
          // Check if mapping already exists
          const existingMapping = await supabaseClient.getSyncMetadata(
            hygraphMember.id,
            EntityType.TEAM_MEMBER
          );

          if (existingMapping && existingMapping.supabase_id) {
            logger.info(`Mapping already exists for ${hygraphMember.email}`);
            result.matched++;
            continue;
          }

          // Find matching Supabase record by email
          const matchedSupabaseMember = supabaseMembers.find(
            sm => sm.email.toLowerCase() === hygraphMember.email.toLowerCase()
          );

          if (matchedSupabaseMember) {
            logger.info(`✓ Matched: ${hygraphMember.email} → ${matchedSupabaseMember.email}`);
            result.matched++;

            if (options.dryRun) {
              logger.info(`[DRY RUN] Would create mapping for ${hygraphMember.email}`);
              continue;
            }

            // Create or update sync metadata
            if (existingMapping) {
              await supabaseClient.updateSyncMetadata(
                hygraphMember.id,
                EntityType.TEAM_MEMBER,
                {
                  supabaseId: matchedSupabaseMember.id,
                  syncStatus: SyncStatus.SYNCED
                }
              );
            } else {
              await supabaseClient.createSyncMetadata({
                hygraphId: hygraphMember.id,
                supabaseId: matchedSupabaseMember.id,
                entityType: EntityType.TEAM_MEMBER,
                syncStatus: SyncStatus.SYNCED
              });
            }

            // Update Supabase record with hygraph_id
            if (!matchedSupabaseMember.hygraph_id) {
              await supabaseClient.updateTeamMember(matchedSupabaseMember.id, {
                hygraph_id: hygraphMember.id
              });
            }

            // Update Hygraph record with supabaseUserId
            if (!hygraphMember.supabaseUserId && matchedSupabaseMember.user_id) {
              await hygraphClient.updateTeamMember(hygraphMember.id, {
                supabaseUserId: matchedSupabaseMember.user_id
              });
            }

            result.created++;

          } else {
            logger.warn(`✗ No match found for Hygraph team member: ${hygraphMember.email}`);
            result.unmatched++;
          }

        } catch (error: any) {
          logger.error(`Failed to establish mapping for ${hygraphMember.email}:`, error);
          result.errors.push({
            id: hygraphMember.id,
            error: error.message
          });
        }
      }

      // Check for unmatched Supabase records
      for (const supabaseMember of supabaseMembers) {
        if (!supabaseMember.hygraph_id) {
          logger.warn(`Supabase team member has no Hygraph mapping: ${supabaseMember.email}`);
        }
      }

    } catch (error: any) {
      logger.error('Failed to establish team member mappings:', error);
      throw error;
    }

    return result;
  }

  /**
   * Run mapping establishment
   */
  async establish(options: MappingOptions): Promise<void> {
    logger.info('=== Establishing Sync Mappings ===');
    logger.info(`Options: ${JSON.stringify(options, null, 2)}`);

    const startTime = Date.now();
    const results: MappingResult[] = [];

    try {
      // Determine which entities to process
      const entitiesToProcess: EntityType[] = options.entity
        ? [options.entity as EntityType]
        : [EntityType.PRACTICE_AREA, EntityType.TEAM_MEMBER];

      // Process each entity type
      for (const entityType of entitiesToProcess) {
        logger.info(`\n--- Processing ${entityType} ---`);

        let result: MappingResult;

        switch (entityType) {
          case EntityType.PRACTICE_AREA:
            result = await this.establishPracticeAreaMappings(options);
            break;
          case EntityType.TEAM_MEMBER:
            result = await this.establishTeamMemberMappings(options);
            break;
          default:
            logger.warn(`Mapping establishment not implemented for ${entityType}`);
            continue;
        }

        results.push(result);

        // Print result summary
        logger.info(`\n${entityType} Mapping Summary:`);
        logger.info(`  Hygraph Records: ${result.totalHygraph}`);
        logger.info(`  Supabase Records: ${result.totalSupabase}`);
        logger.info(`  Matched: ${result.matched}`);
        logger.info(`  Unmatched: ${result.unmatched}`);
        logger.info(`  Created: ${result.created}`);

        if (result.errors.length > 0) {
          logger.error(`  Errors:`);
          result.errors.forEach(err => {
            logger.error(`    - ${err.id}: ${err.error}`);
          });
        }
      }

      const duration = ((Date.now() - startTime) / 1000).toFixed(2);

      logger.info('\n=== Mapping Establishment Complete ===');
      logger.info(`Duration: ${duration}s`);

      // Print overall summary
      const totalMatched = results.reduce((sum, r) => sum + r.matched, 0);
      const totalUnmatched = results.reduce((sum, r) => sum + r.unmatched, 0);
      const totalCreated = results.reduce((sum, r) => sum + r.created, 0);

      logger.info(`\nOverall Summary:`);
      logger.info(`  Total Matched: ${totalMatched}`);
      logger.info(`  Total Unmatched: ${totalUnmatched}`);
      logger.info(`  Total Created: ${totalCreated}`);

      if (options.dryRun) {
        logger.info('\n[DRY RUN] No changes were made');
      }

      // Exit with error code if there are unmatched records
      if (totalUnmatched > 0) {
        logger.warn('\nWarning: Some records could not be matched');
      }

    } catch (error: any) {
      logger.error('Mapping establishment failed:', error);
      process.exit(1);
    }
  }
}

// CLI setup
const program = new Command();

program
  .name('establish-sync-mappings')
  .description('Establish reference mappings between Hygraph and Supabase')
  .option('--entity <type>', 'Establish mappings for specific entity type')
  .option('--dry-run', 'Preview mappings without creating them', false)
  .option('--match-by <field>', 'Field to use for matching (email, slug, name, supabaseId)', 'slug')
  .action(async (options) => {
    const establisher = new SyncMappingEstablisher();

    const mappingOptions: MappingOptions = {
      entity: options.entity,
      dryRun: options.dryRun,
      matchBy: options.matchBy
    };

    await establisher.establish(mappingOptions);
  });

program.parse(process.argv);
