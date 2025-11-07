import { Pool } from 'pg';
import { Logger } from 'winston';
import { ConflictData, EntityType } from '../types';
import { ConflictResolutionService } from './ConflictResolutionService';

/**
 * Service for detecting conflicts during synchronization
 */
export class ConflictDetectionService {
  constructor(
    private db: Pool,
    private logger: Logger,
    private conflictResolutionService: ConflictResolutionService
  ) {}

  /**
   * Detect conflicts by comparing field values
   */
  detectConflicts(
    hygraphData: Record<string, any>,
    supabaseData: Record<string, any>,
    fieldsToCompare: string[]
  ): string[] {
    const conflictFields: string[] = [];

    for (const field of fieldsToCompare) {
      const hygraphValue = hygraphData[field];
      const supabaseValue = supabaseData[field];

      // Skip if both are null/undefined
      if (hygraphValue == null && supabaseValue == null) {
        continue;
      }

      // Detect conflict if values differ
      if (!this.valuesEqual(hygraphValue, supabaseValue)) {
        conflictFields.push(field);
      }
    }

    return conflictFields;
  }

  /**
   * Handle detected conflict by creating a conflict resolution record
   */
  async handleConflict(
    entityType: EntityType,
    hygraphId: string,
    supabaseId: string | null,
    hygraphData: Record<string, any>,
    supabaseData: Record<string, any>,
    conflictFields: string[]
  ): Promise<void> {
    try {
      // Get sync metadata ID
      const syncMetadataQuery = `
        SELECT id FROM sync_metadata
        WHERE hygraph_id = $1 AND entity_type = $2
      `;
      const result = await this.db.query(syncMetadataQuery, [hygraphId, entityType]);

      if (result.rows.length === 0) {
        this.logger.warn('Sync metadata not found for conflict', {
          hygraphId,
          entityType
        });
        return;
      }

      const syncMetadataId = result.rows[0].id;

      // Create conflict data
      const conflictData: ConflictData = {
        entityType,
        hygraphId,
        supabaseId: supabaseId || '',
        hygraphData,
        supabaseData,
        conflictFields,
        detectedAt: new Date()
      };

      // Create conflict resolution record
      await this.conflictResolutionService.createConflictResolution(
        conflictData,
        syncMetadataId
      );

      // Update sync_metadata to mark as conflict
      await this.db.query(
        `UPDATE sync_metadata 
         SET sync_status = 'conflict', 
             conflict_data = $1,
             updated_at = NOW()
         WHERE id = $2`,
        [JSON.stringify(conflictData), syncMetadataId]
      );

      this.logger.info('Conflict detected and logged', {
        entityType,
        hygraphId,
        conflictFields
      });
    } catch (error) {
      this.logger.error('Failed to handle conflict', {
        error,
        entityType,
        hygraphId
      });
      throw error;
    }
  }

  /**
   * Check if a conflict should be auto-resolved
   */
  shouldAutoResolve(
    entityType: EntityType,
    conflictFields: string[]
  ): { autoResolve: boolean; strategy?: 'hygraph_wins' | 'supabase_wins' } {
    // Auto-resolve rules based on entity type and fields
    
    // For practice areas, Hygraph is authoritative for content
    if (entityType === EntityType.PRACTICE_AREA) {
      const contentFields = ['name', 'description', 'shortDescription', 'displayOrder'];
      const hasOnlyContentConflicts = conflictFields.every(f => contentFields.includes(f));
      
      if (hasOnlyContentConflicts) {
        return { autoResolve: true, strategy: 'hygraph_wins' };
      }
    }

    // For team members, Supabase is authoritative for email
    if (entityType === EntityType.TEAM_MEMBER) {
      if (conflictFields.length === 1 && conflictFields[0] === 'email') {
        return { autoResolve: true, strategy: 'supabase_wins' };
      }
    }

    // For insights and resources, Hygraph is always authoritative
    if (entityType === EntityType.INSIGHT || entityType === EntityType.RESOURCE) {
      return { autoResolve: true, strategy: 'hygraph_wins' };
    }

    // Default: require manual resolution
    return { autoResolve: false };
  }

  /**
   * Auto-resolve a conflict if possible
   */
  async autoResolveConflict(
    conflictId: string,
    strategy: 'hygraph_wins' | 'supabase_wins'
  ): Promise<void> {
    try {
      await this.conflictResolutionService.resolveConflict({
        conflictId,
        resolutionStrategy: strategy,
        resolvedBy: 'system-auto-resolve',
        notes: `Auto-resolved using ${strategy} strategy`
      });

      this.logger.info('Conflict auto-resolved', {
        conflictId,
        strategy
      });
    } catch (error) {
      this.logger.error('Failed to auto-resolve conflict', {
        error,
        conflictId,
        strategy
      });
      throw error;
    }
  }

  /**
   * Compare two values for equality
   */
  private valuesEqual(value1: any, value2: any): boolean {
    // Handle null/undefined
    if (value1 == null && value2 == null) return true;
    if (value1 == null || value2 == null) return false;

    // Handle dates
    if (value1 instanceof Date && value2 instanceof Date) {
      return value1.getTime() === value2.getTime();
    }

    // Handle arrays
    if (Array.isArray(value1) && Array.isArray(value2)) {
      if (value1.length !== value2.length) return false;
      return value1.every((item, index) => this.valuesEqual(item, value2[index]));
    }

    // Handle objects
    if (typeof value1 === 'object' && typeof value2 === 'object') {
      const keys1 = Object.keys(value1);
      const keys2 = Object.keys(value2);
      
      if (keys1.length !== keys2.length) return false;
      
      return keys1.every(key => this.valuesEqual(value1[key], value2[key]));
    }

    // Handle primitives
    return value1 === value2;
  }
}
