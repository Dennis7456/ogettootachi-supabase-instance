#!/usr/bin/env ts-node

/**
 * Data Integrity Validation Script
 * 
 * This script validates data integrity between Hygraph and Supabase,
 * checking for orphaned records, missing mappings, and data inconsistencies.
 * 
 * Usage:
 *   npm run validate:integrity [options]
 * 
 * Options:
 *   --entity <type>     Validate specific entity type
 *   --fix               Attempt to fix issues automatically
 *   --report <file>     Save validation report to file
 */

import { Command } from 'commander';
import { writeFileSync } from 'fs';
import { logger } from '../src/utils/logger';
import { supabaseClient } from '../src/clients/SupabaseClient';
import { hygraphClient } from '../src/clients/HygraphClient';
import { EntityType } from '../src/types';

interface ValidationOptions {
  entity?: string;
  fix: boolean;
  report?: string;
}

interface ValidationIssue {
  severity: 'critical' | 'high' | 'medium' | 'low';
  entityType: EntityType;
  issueType: string;
  description: string;
  hygraphId?: string;
  supabaseId?: string;
  details?: any;
}

interface ValidationReport {
  timestamp: Date;
  totalIssues: number;
  criticalIssues: number;
  highIssues: number;
  mediumIssues: number;
  lowIssues: number;
  issues: ValidationIssue[];
  fixedIssues: number;
  entityReports: Record<string, EntityValidationReport>;
}

interface EntityValidationReport {
  entityType: EntityType;
  hygraphCount: number;
  supabaseCount: number;
  mappedCount: number;
  orphanedHygraph: number;
  orphanedSupabase: number;
  missingMappings: number;
  dataInconsistencies: number;
}

class DataIntegrityValidator {
  private issues: ValidationIssue[] = [];
  private fixedCount: number = 0;

  /**
   * Add validation issue
   */
  private addIssue(issue: ValidationIssue): void {
    this.issues.push(issue);
    
    const severityColor = {
      critical: '\x1b[31m', // Red
      high: '\x1b[33m',     // Yellow
      medium: '\x1b[36m',   // Cyan
      low: '\x1b[37m'       // White
    };

    const color = severityColor[issue.severity];
    const reset = '\x1b[0m';

    logger.warn(`${color}[${issue.severity.toUpperCase()}]${reset} ${issue.issueType}: ${issue.description}`);
  }

  /**
   * Validate practice areas
   */
  async validatePracticeAreas(options: ValidationOptions): Promise<EntityValidationReport> {
    logger.info('Validating practice areas...');

    const report: EntityValidationReport = {
      entityType: EntityType.PRACTICE_AREA,
      hygraphCount: 0,
      supabaseCount: 0,
      mappedCount: 0,
      orphanedHygraph: 0,
      orphanedSupabase: 0,
      missingMappings: 0,
      dataInconsistencies: 0
    };

    try {
      // Fetch all practice areas from both systems
      const hygraphAreas = await hygraphClient.listPracticeAreas();
      const supabaseAreas = await supabaseClient.listPracticeAreas();
      const syncMetadata = await supabaseClient.listSyncMetadata(EntityType.PRACTICE_AREA);

      report.hygraphCount = hygraphAreas.length;
      report.supabaseCount = supabaseAreas.length;
      report.mappedCount = syncMetadata.filter(m => m.supabase_id).length;

      // Check for orphaned Hygraph records
      for (const hygraphArea of hygraphAreas) {
        const metadata = syncMetadata.find(m => m.hygraph_id === hygraphArea.id);

        if (!metadata || !metadata.supabase_id) {
          report.orphanedHygraph++;
          this.addIssue({
            severity: 'high',
            entityType: EntityType.PRACTICE_AREA,
            issueType: 'orphaned_hygraph',
            description: `Hygraph practice area "${hygraphArea.name}" has no Supabase mapping`,
            hygraphId: hygraphArea.id
          });
        } else {
          // Verify Supabase record exists
          const supabaseArea = supabaseAreas.find(sa => sa.id === metadata.supabase_id);

          if (!supabaseArea) {
            report.orphanedHygraph++;
            this.addIssue({
              severity: 'critical',
              entityType: EntityType.PRACTICE_AREA,
              issueType: 'broken_mapping',
              description: `Hygraph practice area "${hygraphArea.name}" mapped to non-existent Supabase record`,
              hygraphId: hygraphArea.id,
              supabaseId: metadata.supabase_id
            });
          } else {
            // Check data consistency
            if (hygraphArea.name !== supabaseArea.name) {
              report.dataInconsistencies++;
              this.addIssue({
                severity: 'medium',
                entityType: EntityType.PRACTICE_AREA,
                issueType: 'data_mismatch',
                description: `Name mismatch: Hygraph="${hygraphArea.name}" vs Supabase="${supabaseArea.name}"`,
                hygraphId: hygraphArea.id,
                supabaseId: supabaseArea.id,
                details: {
                  hygraphName: hygraphArea.name,
                  supabaseName: supabaseArea.name
                }
              });
            }

            if (hygraphArea.slug !== supabaseArea.slug) {
              report.dataInconsistencies++;
              this.addIssue({
                severity: 'medium',
                entityType: EntityType.PRACTICE_AREA,
                issueType: 'data_mismatch',
                description: `Slug mismatch: Hygraph="${hygraphArea.slug}" vs Supabase="${supabaseArea.slug}"`,
                hygraphId: hygraphArea.id,
                supabaseId: supabaseArea.id,
                details: {
                  hygraphSlug: hygraphArea.slug,
                  supabaseSlug: supabaseArea.slug
                }
              });
            }
          }
        }
      }

      // Check for orphaned Supabase records
      for (const supabaseArea of supabaseAreas) {
        if (!supabaseArea.hygraph_id) {
          report.orphanedSupabase++;
          this.addIssue({
            severity: 'high',
            entityType: EntityType.PRACTICE_AREA,
            issueType: 'orphaned_supabase',
            description: `Supabase practice area "${supabaseArea.name}" has no Hygraph mapping`,
            supabaseId: supabaseArea.id
          });
        } else {
          // Verify Hygraph record exists
          const hygraphArea = hygraphAreas.find(ha => ha.id === supabaseArea.hygraph_id);

          if (!hygraphArea) {
            report.orphanedSupabase++;
            this.addIssue({
              severity: 'critical',
              entityType: EntityType.PRACTICE_AREA,
              issueType: 'broken_reference',
              description: `Supabase practice area "${supabaseArea.name}" references non-existent Hygraph record`,
              supabaseId: supabaseArea.id,
              hygraphId: supabaseArea.hygraph_id
            });

            // Fix if requested
            if (options.fix) {
              logger.info(`Fixing: Clearing invalid hygraph_id for ${supabaseArea.name}`);
              await supabaseClient.updatePracticeArea(supabaseArea.id, {
                hygraph_id: null as any
              });
              this.fixedCount++;
            }
          }
        }
      }

      // Check for missing sync metadata
      for (const supabaseArea of supabaseAreas) {
        if (supabaseArea.hygraph_id) {
          const metadata = syncMetadata.find(
            m => m.hygraph_id === supabaseArea.hygraph_id && m.supabase_id === supabaseArea.id
          );

          if (!metadata) {
            report.missingMappings++;
            this.addIssue({
              severity: 'medium',
              entityType: EntityType.PRACTICE_AREA,
              issueType: 'missing_metadata',
              description: `Missing sync metadata for practice area "${supabaseArea.name}"`,
              hygraphId: supabaseArea.hygraph_id,
              supabaseId: supabaseArea.id
            });

            // Fix if requested
            if (options.fix) {
              logger.info(`Fixing: Creating sync metadata for ${supabaseArea.name}`);
              await supabaseClient.createSyncMetadata({
                hygraphId: supabaseArea.hygraph_id,
                supabaseId: supabaseArea.id,
                entityType: EntityType.PRACTICE_AREA
              });
              this.fixedCount++;
            }
          }
        }
      }

    } catch (error: any) {
      logger.error('Practice area validation failed:', error);
      this.addIssue({
        severity: 'critical',
        entityType: EntityType.PRACTICE_AREA,
        issueType: 'validation_error',
        description: `Validation failed: ${error.message}`
      });
    }

    return report;
  }

  /**
   * Validate team members
   */
  async validateTeamMembers(options: ValidationOptions): Promise<EntityValidationReport> {
    logger.info('Validating team members...');

    const report: EntityValidationReport = {
      entityType: EntityType.TEAM_MEMBER,
      hygraphCount: 0,
      supabaseCount: 0,
      mappedCount: 0,
      orphanedHygraph: 0,
      orphanedSupabase: 0,
      missingMappings: 0,
      dataInconsistencies: 0
    };

    try {
      // Fetch all team members from both systems
      const hygraphMembers = await hygraphClient.listTeamMembers();
      const supabaseMembers = await supabaseClient.listTeamMembers();
      const syncMetadata = await supabaseClient.listSyncMetadata(EntityType.TEAM_MEMBER);

      report.hygraphCount = hygraphMembers.length;
      report.supabaseCount = supabaseMembers.length;
      report.mappedCount = syncMetadata.filter(m => m.supabase_id).length;

      // Check for orphaned Hygraph records
      for (const hygraphMember of hygraphMembers) {
        const metadata = syncMetadata.find(m => m.hygraph_id === hygraphMember.id);

        if (!metadata || !metadata.supabase_id) {
          report.orphanedHygraph++;
          this.addIssue({
            severity: 'high',
            entityType: EntityType.TEAM_MEMBER,
            issueType: 'orphaned_hygraph',
            description: `Hygraph team member "${hygraphMember.email}" has no Supabase mapping`,
            hygraphId: hygraphMember.id
          });
        } else {
          // Verify Supabase record exists
          const supabaseMember = supabaseMembers.find(sm => sm.id === metadata.supabase_id);

          if (!supabaseMember) {
            report.orphanedHygraph++;
            this.addIssue({
              severity: 'critical',
              entityType: EntityType.TEAM_MEMBER,
              issueType: 'broken_mapping',
              description: `Hygraph team member "${hygraphMember.email}" mapped to non-existent Supabase record`,
              hygraphId: hygraphMember.id,
              supabaseId: metadata.supabase_id
            });
          } else {
            // Check email consistency (critical for team members)
            if (hygraphMember.email.toLowerCase() !== supabaseMember.email.toLowerCase()) {
              report.dataInconsistencies++;
              this.addIssue({
                severity: 'critical',
                entityType: EntityType.TEAM_MEMBER,
                issueType: 'email_mismatch',
                description: `Email mismatch: Hygraph="${hygraphMember.email}" vs Supabase="${supabaseMember.email}"`,
                hygraphId: hygraphMember.id,
                supabaseId: supabaseMember.id,
                details: {
                  hygraphEmail: hygraphMember.email,
                  supabaseEmail: supabaseMember.email
                }
              });
            }

            // Check name consistency
            if (hygraphMember.firstName !== supabaseMember.first_name ||
                hygraphMember.lastName !== supabaseMember.last_name) {
              report.dataInconsistencies++;
              this.addIssue({
                severity: 'low',
                entityType: EntityType.TEAM_MEMBER,
                issueType: 'name_mismatch',
                description: `Name mismatch for ${hygraphMember.email}`,
                hygraphId: hygraphMember.id,
                supabaseId: supabaseMember.id,
                details: {
                  hygraphName: `${hygraphMember.firstName} ${hygraphMember.lastName}`,
                  supabaseName: `${supabaseMember.first_name} ${supabaseMember.last_name}`
                }
              });
            }
          }
        }
      }

      // Check for orphaned Supabase records
      for (const supabaseMember of supabaseMembers) {
        if (!supabaseMember.hygraph_id) {
          report.orphanedSupabase++;
          this.addIssue({
            severity: 'high',
            entityType: EntityType.TEAM_MEMBER,
            issueType: 'orphaned_supabase',
            description: `Supabase team member "${supabaseMember.email}" has no Hygraph mapping`,
            supabaseId: supabaseMember.id
          });
        } else {
          // Verify Hygraph record exists
          const hygraphMember = hygraphMembers.find(hm => hm.id === supabaseMember.hygraph_id);

          if (!hygraphMember) {
            report.orphanedSupabase++;
            this.addIssue({
              severity: 'critical',
              entityType: EntityType.TEAM_MEMBER,
              issueType: 'broken_reference',
              description: `Supabase team member "${supabaseMember.email}" references non-existent Hygraph record`,
              supabaseId: supabaseMember.id,
              hygraphId: supabaseMember.hygraph_id
            });

            // Fix if requested
            if (options.fix) {
              logger.info(`Fixing: Clearing invalid hygraph_id for ${supabaseMember.email}`);
              await supabaseClient.updateTeamMember(supabaseMember.id, {
                hygraph_id: null as any
              });
              this.fixedCount++;
            }
          }
        }
      }

      // Check for missing sync metadata
      for (const supabaseMember of supabaseMembers) {
        if (supabaseMember.hygraph_id) {
          const metadata = syncMetadata.find(
            m => m.hygraph_id === supabaseMember.hygraph_id && m.supabase_id === supabaseMember.id
          );

          if (!metadata) {
            report.missingMappings++;
            this.addIssue({
              severity: 'medium',
              entityType: EntityType.TEAM_MEMBER,
              issueType: 'missing_metadata',
              description: `Missing sync metadata for team member "${supabaseMember.email}"`,
              hygraphId: supabaseMember.hygraph_id,
              supabaseId: supabaseMember.id
            });

            // Fix if requested
            if (options.fix) {
              logger.info(`Fixing: Creating sync metadata for ${supabaseMember.email}`);
              await supabaseClient.createSyncMetadata({
                hygraphId: supabaseMember.hygraph_id,
                supabaseId: supabaseMember.id,
                entityType: EntityType.TEAM_MEMBER
              });
              this.fixedCount++;
            }
          }
        }
      }

    } catch (error: any) {
      logger.error('Team member validation failed:', error);
      this.addIssue({
        severity: 'critical',
        entityType: EntityType.TEAM_MEMBER,
        issueType: 'validation_error',
        description: `Validation failed: ${error.message}`
      });
    }

    return report;
  }

  /**
   * Run validation
   */
  async validate(options: ValidationOptions): Promise<ValidationReport> {
    logger.info('=== Starting Data Integrity Validation ===');
    logger.info(`Options: ${JSON.stringify(options, null, 2)}`);

    const startTime = Date.now();
    const entityReports: Record<string, EntityValidationReport> = {};

    try {
      // Determine which entities to validate
      const entitiesToValidate: EntityType[] = options.entity
        ? [options.entity as EntityType]
        : [EntityType.PRACTICE_AREA, EntityType.TEAM_MEMBER];

      // Validate each entity type
      for (const entityType of entitiesToValidate) {
        logger.info(`\n--- Validating ${entityType} ---`);

        let report: EntityValidationReport;

        switch (entityType) {
          case EntityType.PRACTICE_AREA:
            report = await this.validatePracticeAreas(options);
            break;
          case EntityType.TEAM_MEMBER:
            report = await this.validateTeamMembers(options);
            break;
          default:
            logger.warn(`Validation not implemented for ${entityType}`);
            continue;
        }

        entityReports[entityType] = report;

        // Print entity report
        logger.info(`\n${entityType} Validation Report:`);
        logger.info(`  Hygraph Records: ${report.hygraphCount}`);
        logger.info(`  Supabase Records: ${report.supabaseCount}`);
        logger.info(`  Mapped Records: ${report.mappedCount}`);
        logger.info(`  Orphaned Hygraph: ${report.orphanedHygraph}`);
        logger.info(`  Orphaned Supabase: ${report.orphanedSupabase}`);
        logger.info(`  Missing Mappings: ${report.missingMappings}`);
        logger.info(`  Data Inconsistencies: ${report.dataInconsistencies}`);
      }

      const duration = ((Date.now() - startTime) / 1000).toFixed(2);

      // Create validation report
      const validationReport: ValidationReport = {
        timestamp: new Date(),
        totalIssues: this.issues.length,
        criticalIssues: this.issues.filter(i => i.severity === 'critical').length,
        highIssues: this.issues.filter(i => i.severity === 'high').length,
        mediumIssues: this.issues.filter(i => i.severity === 'medium').length,
        lowIssues: this.issues.filter(i => i.severity === 'low').length,
        issues: this.issues,
        fixedIssues: this.fixedCount,
        entityReports
      };

      logger.info('\n=== Validation Complete ===');
      logger.info(`Duration: ${duration}s`);
      logger.info(`\nOverall Summary:`);
      logger.info(`  Total Issues: ${validationReport.totalIssues}`);
      logger.info(`  Critical: ${validationReport.criticalIssues}`);
      logger.info(`  High: ${validationReport.highIssues}`);
      logger.info(`  Medium: ${validationReport.mediumIssues}`);
      logger.info(`  Low: ${validationReport.lowIssues}`);

      if (options.fix) {
        logger.info(`  Fixed: ${this.fixedCount}`);
      }

      // Save report if requested
      if (options.report) {
        const reportJson = JSON.stringify(validationReport, null, 2);
        writeFileSync(options.report, reportJson);
        logger.info(`\nValidation report saved to: ${options.report}`);
      }

      // Exit with error code if critical issues found
      if (validationReport.criticalIssues > 0) {
        logger.error('\n⚠️  Critical issues found! Please review and fix.');
        process.exit(1);
      }

      return validationReport;

    } catch (error: any) {
      logger.error('Validation failed:', error);
      process.exit(1);
    }
  }
}

// CLI setup
const program = new Command();

program
  .name('validate-data-integrity')
  .description('Validate data integrity between Hygraph and Supabase')
  .option('--entity <type>', 'Validate specific entity type')
  .option('--fix', 'Attempt to fix issues automatically', false)
  .option('--report <file>', 'Save validation report to file')
  .action(async (options) => {
    const validator = new DataIntegrityValidator();

    const validationOptions: ValidationOptions = {
      entity: options.entity,
      fix: options.fix,
      report: options.report
    };

    await validator.validate(validationOptions);
  });

program.parse(process.argv);
