import { Pool } from 'pg';
import { Logger } from 'winston';
import {
  ConflictData,
  ResolutionStrategy,
  ResolutionResult,
  EntityType,
  SyncStatus
} from '../types';
import { ConflictResolutionError } from '../utils/errors';

export interface ConflictResolution {
  id: string;
  syncMetadataId: string;
  entityType: EntityType;
  hygraphId: string;
  supabaseId: string | null;
  conflictFields: string[];
  hygraphValues: Record<string, any>;
  supabaseValues: Record<string, any>;
  resolutionStrategy: 'hygraph_wins' | 'supabase_wins' | 'merge' | 'manual';
  fieldResolutions?: Record<string, 'hygraph' | 'supabase' | 'custom'>;
  resolvedValues?: Record<string, any>;
  resolvedBy?: string;
  resolvedAt?: Date;
  status: 'pending' | 'approved' | 'rejected' | 'auto_resolved';
  notes?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface ConflictAuditLog {
  id: string;
  conflictResolutionId: string;
  action: 'detected' | 'reviewed' | 'resolved' | 'approved' | 'rejected' | 'reopened';
  performedBy: string;
  previousState?: Record<string, any>;
  newState?: Record<string, any>;
  notes?: string;
  ipAddress?: string;
  userAgent?: string;
  createdAt: Date;
}

export interface ConflictListFilters {
  status?: 'pending' | 'approved' | 'rejected' | 'auto_resolved';
  entityType?: EntityType;
  fromDate?: Date;
  toDate?: Date;
  limit?: number;
  offset?: number;
}

export interface ConflictResolutionRequest {
  conflictId: string;
  resolutionStrategy: 'hygraph_wins' | 'supabase_wins' | 'merge' | 'manual';
  fieldResolutions?: Record<string, 'hygraph' | 'supabase' | any>;
  resolvedBy: string;
  notes?: string;
  ipAddress?: string;
  userAgent?: string;
}

export class ConflictResolutionService {
  constructor(
    private db: Pool,
    private logger: Logger
  ) {}

  /**
   * Create a new conflict resolution record
   */
  async createConflictResolution(
    conflictData: ConflictData,
    syncMetadataId: string
  ): Promise<ConflictResolution> {
    const client = await this.db.connect();
    
    try {
      await client.query('BEGIN');

      // Insert conflict resolution record
      const insertQuery = `
        INSERT INTO conflict_resolutions (
          sync_metadata_id,
          entity_type,
          hygraph_id,
          supabase_id,
          conflict_fields,
          hygraph_values,
          supabase_values,
          resolution_strategy,
          status
        ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        RETURNING *
      `;

      const result = await client.query(insertQuery, [
        syncMetadataId,
        conflictData.entityType,
        conflictData.hygraphId,
        conflictData.supabaseId,
        JSON.stringify(conflictData.conflictFields),
        JSON.stringify(conflictData.hygraphData),
        JSON.stringify(conflictData.supabaseData),
        'manual', // Default to manual resolution
        'pending'
      ]);

      const conflict = this.mapRowToConflictResolution(result.rows[0]);

      // Create audit log entry
      await this.createAuditLog(
        client,
        conflict.id,
        'detected',
        'system',
        null,
        { status: 'pending', conflictFields: conflictData.conflictFields }
      );

      await client.query('COMMIT');

      this.logger.info('Conflict resolution created', {
        conflictId: conflict.id,
        entityType: conflictData.entityType,
        hygraphId: conflictData.hygraphId
      });

      return conflict;
    } catch (error) {
      await client.query('ROLLBACK');
      this.logger.error('Failed to create conflict resolution', { error });
      throw new ConflictResolutionError('Failed to create conflict resolution', error);
    } finally {
      client.release();
    }
  }

  /**
   * Get all conflicts with optional filters
   */
  async listConflicts(filters: ConflictListFilters = {}): Promise<{
    conflicts: ConflictResolution[];
    total: number;
  }> {
    try {
      const conditions: string[] = [];
      const params: any[] = [];
      let paramIndex = 1;

      if (filters.status) {
        conditions.push(`status = $${paramIndex++}`);
        params.push(filters.status);
      }

      if (filters.entityType) {
        conditions.push(`entity_type = $${paramIndex++}`);
        params.push(filters.entityType);
      }

      if (filters.fromDate) {
        conditions.push(`created_at >= $${paramIndex++}`);
        params.push(filters.fromDate);
      }

      if (filters.toDate) {
        conditions.push(`created_at <= $${paramIndex++}`);
        params.push(filters.toDate);
      }

      const whereClause = conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
      
      // Get total count
      const countQuery = `SELECT COUNT(*) FROM conflict_resolutions ${whereClause}`;
      const countResult = await this.db.query(countQuery, params);
      const total = parseInt(countResult.rows[0].count);

      // Get paginated results
      const limit = filters.limit || 50;
      const offset = filters.offset || 0;
      
      const query = `
        SELECT * FROM conflict_resolutions
        ${whereClause}
        ORDER BY created_at DESC
        LIMIT $${paramIndex++} OFFSET $${paramIndex++}
      `;
      
      params.push(limit, offset);
      
      const result = await this.db.query(query, params);
      const conflicts = result.rows.map(row => this.mapRowToConflictResolution(row));

      return { conflicts, total };
    } catch (error) {
      this.logger.error('Failed to list conflicts', { error, filters });
      throw new ConflictResolutionError('Failed to list conflicts', error);
    }
  }

  /**
   * Get a specific conflict by ID
   */
  async getConflictById(conflictId: string): Promise<ConflictResolution | null> {
    try {
      const query = 'SELECT * FROM conflict_resolutions WHERE id = $1';
      const result = await this.db.query(query, [conflictId]);

      if (result.rows.length === 0) {
        return null;
      }

      return this.mapRowToConflictResolution(result.rows[0]);
    } catch (error) {
      this.logger.error('Failed to get conflict by ID', { error, conflictId });
      throw new ConflictResolutionError('Failed to get conflict', error);
    }
  }

  /**
   * Resolve a conflict with the specified strategy
   */
  async resolveConflict(request: ConflictResolutionRequest): Promise<ResolutionResult> {
    const client = await this.db.connect();

    try {
      await client.query('BEGIN');

      // Get the conflict
      const conflict = await this.getConflictById(request.conflictId);
      if (!conflict) {
        throw new ConflictResolutionError('Conflict not found');
      }

      if (conflict.status !== 'pending') {
        throw new ConflictResolutionError(`Conflict already ${conflict.status}`);
      }

      // Calculate resolved values based on strategy
      const resolvedValues = this.calculateResolvedValues(
        conflict,
        request.resolutionStrategy,
        request.fieldResolutions
      );

      // Update conflict resolution record
      const updateQuery = `
        UPDATE conflict_resolutions
        SET resolution_strategy = $1,
            field_resolutions = $2,
            resolved_values = $3,
            resolved_by = $4,
            resolved_at = NOW(),
            status = $5,
            notes = $6,
            updated_at = NOW()
        WHERE id = $7
        RETURNING *
      `;

      const result = await client.query(updateQuery, [
        request.resolutionStrategy,
        JSON.stringify(request.fieldResolutions || {}),
        JSON.stringify(resolvedValues),
        request.resolvedBy,
        'approved',
        request.notes,
        request.conflictId
      ]);

      const updatedConflict = this.mapRowToConflictResolution(result.rows[0]);

      // Create audit log
      await this.createAuditLog(
        client,
        request.conflictId,
        'resolved',
        request.resolvedBy,
        { status: 'pending' },
        { status: 'approved', resolutionStrategy: request.resolutionStrategy },
        request.notes,
        request.ipAddress,
        request.userAgent
      );

      // Update sync_metadata to clear conflict status
      await client.query(
        `UPDATE sync_metadata 
         SET sync_status = $1, conflict_data = NULL, updated_at = NOW()
         WHERE id = $2`,
        [SyncStatus.SYNCED, conflict.syncMetadataId]
      );

      await client.query('COMMIT');

      this.logger.info('Conflict resolved', {
        conflictId: request.conflictId,
        strategy: request.resolutionStrategy,
        resolvedBy: request.resolvedBy
      });

      return {
        success: true,
        resolvedData: resolvedValues
      };
    } catch (error) {
      await client.query('ROLLBACK');
      this.logger.error('Failed to resolve conflict', { error, request });
      
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    } finally {
      client.release();
    }
  }

  /**
   * Reject a conflict resolution
   */
  async rejectConflict(
    conflictId: string,
    rejectedBy: string,
    reason: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    const client = await this.db.connect();

    try {
      await client.query('BEGIN');

      const updateQuery = `
        UPDATE conflict_resolutions
        SET status = 'rejected',
            notes = $1,
            resolved_by = $2,
            resolved_at = NOW(),
            updated_at = NOW()
        WHERE id = $3 AND status = 'pending'
        RETURNING *
      `;

      const result = await client.query(updateQuery, [reason, rejectedBy, conflictId]);

      if (result.rows.length === 0) {
        throw new ConflictResolutionError('Conflict not found or already processed');
      }

      // Create audit log
      await this.createAuditLog(
        client,
        conflictId,
        'rejected',
        rejectedBy,
        { status: 'pending' },
        { status: 'rejected' },
        reason,
        ipAddress,
        userAgent
      );

      await client.query('COMMIT');

      this.logger.info('Conflict rejected', { conflictId, rejectedBy });
    } catch (error) {
      await client.query('ROLLBACK');
      this.logger.error('Failed to reject conflict', { error, conflictId });
      throw new ConflictResolutionError('Failed to reject conflict', error);
    } finally {
      client.release();
    }
  }

  /**
   * Get audit log for a conflict
   */
  async getConflictAuditLog(conflictId: string): Promise<ConflictAuditLog[]> {
    try {
      const query = `
        SELECT * FROM conflict_audit_logs
        WHERE conflict_resolution_id = $1
        ORDER BY created_at ASC
      `;

      const result = await this.db.query(query, [conflictId]);
      return result.rows.map(row => this.mapRowToAuditLog(row));
    } catch (error) {
      this.logger.error('Failed to get conflict audit log', { error, conflictId });
      throw new ConflictResolutionError('Failed to get audit log', error);
    }
  }

  /**
   * Get conflict statistics
   */
  async getConflictStatistics(): Promise<{
    total: number;
    pending: number;
    approved: number;
    rejected: number;
    autoResolved: number;
    byEntityType: Record<string, number>;
  }> {
    try {
      const statsQuery = `
        SELECT 
          COUNT(*) as total,
          COUNT(*) FILTER (WHERE status = 'pending') as pending,
          COUNT(*) FILTER (WHERE status = 'approved') as approved,
          COUNT(*) FILTER (WHERE status = 'rejected') as rejected,
          COUNT(*) FILTER (WHERE status = 'auto_resolved') as auto_resolved
        FROM conflict_resolutions
      `;

      const entityQuery = `
        SELECT entity_type, COUNT(*) as count
        FROM conflict_resolutions
        GROUP BY entity_type
      `;

      const [statsResult, entityResult] = await Promise.all([
        this.db.query(statsQuery),
        this.db.query(entityQuery)
      ]);

      const stats = statsResult.rows[0];
      const byEntityType: Record<string, number> = {};
      
      entityResult.rows.forEach(row => {
        byEntityType[row.entity_type] = parseInt(row.count);
      });

      return {
        total: parseInt(stats.total),
        pending: parseInt(stats.pending),
        approved: parseInt(stats.approved),
        rejected: parseInt(stats.rejected),
        autoResolved: parseInt(stats.auto_resolved),
        byEntityType
      };
    } catch (error) {
      this.logger.error('Failed to get conflict statistics', { error });
      throw new ConflictResolutionError('Failed to get statistics', error);
    }
  }

  /**
   * Calculate resolved values based on resolution strategy
   */
  private calculateResolvedValues(
    conflict: ConflictResolution,
    strategy: 'hygraph_wins' | 'supabase_wins' | 'merge' | 'manual',
    fieldResolutions?: Record<string, any>
  ): Record<string, any> {
    switch (strategy) {
      case 'hygraph_wins':
        return conflict.hygraphValues;
      
      case 'supabase_wins':
        return conflict.supabaseValues;
      
      case 'merge':
        // Merge both, with Hygraph taking precedence for conflicts
        return {
          ...conflict.supabaseValues,
          ...conflict.hygraphValues
        };
      
      case 'manual':
        if (!fieldResolutions) {
          throw new ConflictResolutionError('Field resolutions required for manual strategy');
        }
        
        const resolved: Record<string, any> = {};
        conflict.conflictFields.forEach(field => {
          const resolution = fieldResolutions[field];
          if (resolution === 'hygraph') {
            resolved[field] = conflict.hygraphValues[field];
          } else if (resolution === 'supabase') {
            resolved[field] = conflict.supabaseValues[field];
          } else {
            // Custom value provided
            resolved[field] = resolution;
          }
        });
        
        return resolved;
      
      default:
        throw new ConflictResolutionError(`Unknown resolution strategy: ${strategy}`);
    }
  }

  /**
   * Create an audit log entry
   */
  private async createAuditLog(
    client: any,
    conflictResolutionId: string,
    action: ConflictAuditLog['action'],
    performedBy: string,
    previousState: Record<string, any> | null,
    newState: Record<string, any> | null,
    notes?: string,
    ipAddress?: string,
    userAgent?: string
  ): Promise<void> {
    const query = `
      INSERT INTO conflict_audit_logs (
        conflict_resolution_id,
        action,
        performed_by,
        previous_state,
        new_state,
        notes,
        ip_address,
        user_agent
      ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
    `;

    await client.query(query, [
      conflictResolutionId,
      action,
      performedBy,
      previousState ? JSON.stringify(previousState) : null,
      newState ? JSON.stringify(newState) : null,
      notes,
      ipAddress,
      userAgent
    ]);
  }

  /**
   * Map database row to ConflictResolution object
   */
  private mapRowToConflictResolution(row: any): ConflictResolution {
    return {
      id: row.id,
      syncMetadataId: row.sync_metadata_id,
      entityType: row.entity_type as EntityType,
      hygraphId: row.hygraph_id,
      supabaseId: row.supabase_id,
      conflictFields: row.conflict_fields,
      hygraphValues: row.hygraph_values,
      supabaseValues: row.supabase_values,
      resolutionStrategy: row.resolution_strategy,
      fieldResolutions: row.field_resolutions,
      resolvedValues: row.resolved_values,
      resolvedBy: row.resolved_by,
      resolvedAt: row.resolved_at,
      status: row.status,
      notes: row.notes,
      createdAt: row.created_at,
      updatedAt: row.updated_at
    };
  }

  /**
   * Map database row to ConflictAuditLog object
   */
  private mapRowToAuditLog(row: any): ConflictAuditLog {
    return {
      id: row.id,
      conflictResolutionId: row.conflict_resolution_id,
      action: row.action,
      performedBy: row.performed_by,
      previousState: row.previous_state,
      newState: row.new_state,
      notes: row.notes,
      ipAddress: row.ip_address,
      userAgent: row.user_agent,
      createdAt: row.created_at
    };
  }
}
