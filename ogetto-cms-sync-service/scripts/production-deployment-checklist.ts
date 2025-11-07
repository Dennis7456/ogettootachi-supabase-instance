#!/usr/bin/env ts-node

/**
 * Production Deployment Checklist Script
 * 
 * This script validates that all prerequisites for production deployment are met.
 * 
 * Usage:
 *   npm run deploy:check
 */

import { logger } from '../src/utils/logger';
import { hygraphClient } from '../src/clients/HygraphClient';
import { supabaseClient } from '../src/clients/SupabaseClient';
import { config } from '../src/config';
import { createClient } from 'redis';

interface CheckResult {
  name: string;
  status: 'pass' | 'fail' | 'warn';
  message: string;
  details?: any;
}

class DeploymentChecker {
  private results: CheckResult[] = [];

  /**
   * Add check result
   */
  private addResult(result: CheckResult): void {
    this.results.push(result);

    const statusSymbol = {
      pass: '✓',
      fail: '✗',
      warn: '⚠'
    };

    const statusColor = {
      pass: '\x1b[32m', // Green
      fail: '\x1b[31m', // Red
      warn: '\x1b[33m'  // Yellow
    };

    const color = statusColor[result.status];
    const symbol = statusSymbol[result.status];
    const reset = '\x1b[0m';

    logger.info(`${color}${symbol}${reset} ${result.name}: ${result.message}`);
  }

  /**
   * Check environment variables
   */
  async checkEnvironmentVariables(): Promise<void> {
    logger.info('\n--- Checking Environment Variables ---');

    const requiredVars = [
      'HYGRAPH_ENDPOINT',
      'HYGRAPH_TOKEN',
      'SUPABASE_URL',
      'SUPABASE_ANON_KEY',
      'SUPABASE_SERVICE_ROLE_KEY',
      'DATABASE_URL',
      'REDIS_URL',
      'NODE_ENV',
      'PORT'
    ];

    const missingVars: string[] = [];

    for (const varName of requiredVars) {
      if (!process.env[varName]) {
        missingVars.push(varName);
      }
    }

    if (missingVars.length === 0) {
      this.addResult({
        name: 'Environment Variables',
        status: 'pass',
        message: 'All required environment variables are set'
      });
    } else {
      this.addResult({
        name: 'Environment Variables',
        status: 'fail',
        message: `Missing required variables: ${missingVars.join(', ')}`,
        details: { missingVars }
      });
    }

    // Check NODE_ENV
    if (process.env.NODE_ENV !== 'production') {
      this.addResult({
        name: 'NODE_ENV',
        status: 'warn',
        message: `NODE_ENV is '${process.env.NODE_ENV}', should be 'production'`
      });
    } else {
      this.addResult({
        name: 'NODE_ENV',
        status: 'pass',
        message: 'NODE_ENV is set to production'
      });
    }
  }

  /**
   * Check Hygraph connectivity
   */
  async checkHygraphConnectivity(): Promise<void> {
    logger.info('\n--- Checking Hygraph Connectivity ---');

    try {
      const isHealthy = await hygraphClient.healthCheck();

      if (isHealthy) {
        this.addResult({
          name: 'Hygraph Connection',
          status: 'pass',
          message: 'Successfully connected to Hygraph'
        });

        // Check if content exists
        try {
          const practiceAreas = await hygraphClient.listPracticeAreas();
          this.addResult({
            name: 'Hygraph Content',
            status: 'pass',
            message: `Found ${practiceAreas.length} practice areas in Hygraph`
          });
        } catch (error: any) {
          this.addResult({
            name: 'Hygraph Content',
            status: 'warn',
            message: 'Could not fetch content from Hygraph',
            details: { error: error.message }
          });
        }
      } else {
        this.addResult({
          name: 'Hygraph Connection',
          status: 'fail',
          message: 'Failed to connect to Hygraph'
        });
      }
    } catch (error: any) {
      this.addResult({
        name: 'Hygraph Connection',
        status: 'fail',
        message: `Hygraph connection error: ${error.message}`,
        details: { error: error.message }
      });
    }
  }

  /**
   * Check Supabase connectivity
   */
  async checkSupabaseConnectivity(): Promise<void> {
    logger.info('\n--- Checking Supabase Connectivity ---');

    try {
      const isHealthy = await supabaseClient.healthCheck();

      if (isHealthy) {
        this.addResult({
          name: 'Supabase Connection',
          status: 'pass',
          message: 'Successfully connected to Supabase'
        });

        // Check if tables exist
        try {
          const practiceAreas = await supabaseClient.listPracticeAreas();
          this.addResult({
            name: 'Supabase Tables',
            status: 'pass',
            message: `Found ${practiceAreas.length} practice areas in Supabase`
          });
        } catch (error: any) {
          this.addResult({
            name: 'Supabase Tables',
            status: 'fail',
            message: 'Could not access Supabase tables',
            details: { error: error.message }
          });
        }
      } else {
        this.addResult({
          name: 'Supabase Connection',
          status: 'fail',
          message: 'Failed to connect to Supabase'
        });
      }
    } catch (error: any) {
      this.addResult({
        name: 'Supabase Connection',
        status: 'fail',
        message: `Supabase connection error: ${error.message}`,
        details: { error: error.message }
      });
    }
  }

  /**
   * Check Redis connectivity
   */
  async checkRedisConnectivity(): Promise<void> {
    logger.info('\n--- Checking Redis Connectivity ---');

    try {
      const redisClient = createClient({
        url: config.redis.url
      });

      await redisClient.connect();

      this.addResult({
        name: 'Redis Connection',
        status: 'pass',
        message: 'Successfully connected to Redis'
      });

      // Test Redis operations
      await redisClient.set('deployment-check', 'test');
      const value = await redisClient.get('deployment-check');

      if (value === 'test') {
        this.addResult({
          name: 'Redis Operations',
          status: 'pass',
          message: 'Redis read/write operations working'
        });
      } else {
        this.addResult({
          name: 'Redis Operations',
          status: 'fail',
          message: 'Redis read/write operations failed'
        });
      }

      await redisClient.del('deployment-check');
      await redisClient.quit();

    } catch (error: any) {
      this.addResult({
        name: 'Redis Connection',
        status: 'fail',
        message: `Redis connection error: ${error.message}`,
        details: { error: error.message }
      });
    }
  }

  /**
   * Check sync metadata
   */
  async checkSyncMetadata(): Promise<void> {
    logger.info('\n--- Checking Sync Metadata ---');

    try {
      const practiceAreaMetadata = await supabaseClient.listSyncMetadata('practice_area' as any);
      const teamMemberMetadata = await supabaseClient.listSyncMetadata('team_member' as any);

      const totalMetadata = practiceAreaMetadata.length + teamMemberMetadata.length;

      if (totalMetadata > 0) {
        this.addResult({
          name: 'Sync Metadata',
          status: 'pass',
          message: `Found ${totalMetadata} sync metadata records`,
          details: {
            practiceAreas: practiceAreaMetadata.length,
            teamMembers: teamMemberMetadata.length
          }
        });

        // Check for conflicts
        const conflicts = [...practiceAreaMetadata, ...teamMemberMetadata]
          .filter(m => m.sync_status === 'conflict');

        if (conflicts.length > 0) {
          this.addResult({
            name: 'Sync Conflicts',
            status: 'warn',
            message: `Found ${conflicts.length} unresolved sync conflicts`
          });
        } else {
          this.addResult({
            name: 'Sync Conflicts',
            status: 'pass',
            message: 'No unresolved sync conflicts'
          });
        }
      } else {
        this.addResult({
          name: 'Sync Metadata',
          status: 'warn',
          message: 'No sync metadata found - migration may be needed'
        });
      }
    } catch (error: any) {
      this.addResult({
        name: 'Sync Metadata',
        status: 'fail',
        message: `Failed to check sync metadata: ${error.message}`,
        details: { error: error.message }
      });
    }
  }

  /**
   * Check data integrity
   */
  async checkDataIntegrity(): Promise<void> {
    logger.info('\n--- Checking Data Integrity ---');

    try {
      // Check practice areas
      const hygraphAreas = await hygraphClient.listPracticeAreas();
      const supabaseAreas = await supabaseClient.listPracticeAreas();

      const areasWithMapping = supabaseAreas.filter(a => a.hygraph_id).length;
      const mappingPercentage = supabaseAreas.length > 0
        ? (areasWithMapping / supabaseAreas.length * 100).toFixed(1)
        : 0;

      if (areasWithMapping === supabaseAreas.length) {
        this.addResult({
          name: 'Practice Area Mappings',
          status: 'pass',
          message: `All ${supabaseAreas.length} practice areas have Hygraph mappings`
        });
      } else {
        this.addResult({
          name: 'Practice Area Mappings',
          status: 'warn',
          message: `${mappingPercentage}% of practice areas have Hygraph mappings (${areasWithMapping}/${supabaseAreas.length})`
        });
      }

      // Check team members
      const hygraphMembers = await hygraphClient.listTeamMembers();
      const supabaseMembers = await supabaseClient.listTeamMembers();

      const membersWithMapping = supabaseMembers.filter(m => m.hygraph_id).length;
      const memberMappingPercentage = supabaseMembers.length > 0
        ? (membersWithMapping / supabaseMembers.length * 100).toFixed(1)
        : 0;

      if (membersWithMapping === supabaseMembers.length) {
        this.addResult({
          name: 'Team Member Mappings',
          status: 'pass',
          message: `All ${supabaseMembers.length} team members have Hygraph mappings`
        });
      } else {
        this.addResult({
          name: 'Team Member Mappings',
          status: 'warn',
          message: `${memberMappingPercentage}% of team members have Hygraph mappings (${membersWithMapping}/${supabaseMembers.length})`
        });
      }

    } catch (error: any) {
      this.addResult({
        name: 'Data Integrity',
        status: 'fail',
        message: `Failed to check data integrity: ${error.message}`,
        details: { error: error.message }
      });
    }
  }

  /**
   * Check security configuration
   */
  async checkSecurityConfiguration(): Promise<void> {
    logger.info('\n--- Checking Security Configuration ---');

    // Check JWT secret
    if (process.env.JWT_SECRET && process.env.JWT_SECRET.length >= 32) {
      this.addResult({
        name: 'JWT Secret',
        status: 'pass',
        message: 'JWT secret is configured and secure'
      });
    } else {
      this.addResult({
        name: 'JWT Secret',
        status: 'fail',
        message: 'JWT secret is missing or too short (minimum 32 characters)'
      });
    }

    // Check webhook secret
    if (process.env.WEBHOOK_SECRET && process.env.WEBHOOK_SECRET.length >= 32) {
      this.addResult({
        name: 'Webhook Secret',
        status: 'pass',
        message: 'Webhook secret is configured and secure'
      });
    } else {
      this.addResult({
        name: 'Webhook Secret',
        status: 'warn',
        message: 'Webhook secret is missing or too short (recommended 32+ characters)'
      });
    }

    // Check HTTPS
    if (process.env.NODE_ENV === 'production') {
      if (process.env.FORCE_HTTPS === 'true') {
        this.addResult({
          name: 'HTTPS Enforcement',
          status: 'pass',
          message: 'HTTPS enforcement is enabled'
        });
      } else {
        this.addResult({
          name: 'HTTPS Enforcement',
          status: 'warn',
          message: 'HTTPS enforcement is not enabled (set FORCE_HTTPS=true)'
        });
      }
    }
  }

  /**
   * Run all checks
   */
  async runChecks(): Promise<void> {
    logger.info('=== Production Deployment Checklist ===\n');

    const startTime = Date.now();

    try {
      await this.checkEnvironmentVariables();
      await this.checkHygraphConnectivity();
      await this.checkSupabaseConnectivity();
      await this.checkRedisConnectivity();
      await this.checkSyncMetadata();
      await this.checkDataIntegrity();
      await this.checkSecurityConfiguration();

      const duration = ((Date.now() - startTime) / 1000).toFixed(2);

      // Summary
      logger.info('\n=== Deployment Checklist Summary ===');
      logger.info(`Duration: ${duration}s\n`);

      const passed = this.results.filter(r => r.status === 'pass').length;
      const failed = this.results.filter(r => r.status === 'fail').length;
      const warnings = this.results.filter(r => r.status === 'warn').length;

      logger.info(`Total Checks: ${this.results.length}`);
      logger.info(`✓ Passed: ${passed}`);
      logger.info(`✗ Failed: ${failed}`);
      logger.info(`⚠ Warnings: ${warnings}`);

      if (failed > 0) {
        logger.error('\n⚠️  Deployment readiness check FAILED');
        logger.error('Please fix the failed checks before deploying to production');
        process.exit(1);
      } else if (warnings > 0) {
        logger.warn('\n⚠️  Deployment readiness check PASSED with warnings');
        logger.warn('Review warnings before deploying to production');
        process.exit(0);
      } else {
        logger.info('\n✓ Deployment readiness check PASSED');
        logger.info('System is ready for production deployment');
        process.exit(0);
      }

    } catch (error: any) {
      logger.error('Deployment check failed:', error);
      process.exit(1);
    }
  }
}

// Run checks
const checker = new DeploymentChecker();
checker.runChecks();
