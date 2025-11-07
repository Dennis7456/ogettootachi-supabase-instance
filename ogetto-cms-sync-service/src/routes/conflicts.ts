import { Router, Request, Response, NextFunction } from 'express';
import { ConflictResolutionService } from '../services/ConflictResolutionService';
import { ValidationError } from '../utils/errors';
import { EntityType } from '../types';

export function createConflictsRouter(conflictResolutionService: ConflictResolutionService): Router {
  const router = Router();

  /**
   * GET /conflicts
   * List all conflicts with optional filters
   */
  router.get('/', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const {
        status,
        entityType,
        fromDate,
        toDate,
        limit,
        offset
      } = req.query;

      // Validate filters
      const filters: any = {};

      if (status) {
        if (!['pending', 'approved', 'rejected', 'auto_resolved'].includes(status as string)) {
          throw new ValidationError('Invalid status filter');
        }
        filters.status = status;
      }

      if (entityType) {
        if (!Object.values(EntityType).includes(entityType as EntityType)) {
          throw new ValidationError('Invalid entity type filter');
        }
        filters.entityType = entityType;
      }

      if (fromDate) {
        filters.fromDate = new Date(fromDate as string);
        if (isNaN(filters.fromDate.getTime())) {
          throw new ValidationError('Invalid fromDate format');
        }
      }

      if (toDate) {
        filters.toDate = new Date(toDate as string);
        if (isNaN(filters.toDate.getTime())) {
          throw new ValidationError('Invalid toDate format');
        }
      }

      if (limit) {
        filters.limit = parseInt(limit as string);
        if (isNaN(filters.limit) || filters.limit < 1 || filters.limit > 100) {
          throw new ValidationError('Limit must be between 1 and 100');
        }
      }

      if (offset) {
        filters.offset = parseInt(offset as string);
        if (isNaN(filters.offset) || filters.offset < 0) {
          throw new ValidationError('Offset must be non-negative');
        }
      }

      const result = await conflictResolutionService.listConflicts(filters);

      res.json({
        success: true,
        data: result.conflicts,
        pagination: {
          total: result.total,
          limit: filters.limit || 50,
          offset: filters.offset || 0
        }
      });
    } catch (error) {
      next(error);
    }
  });

  /**
   * GET /conflicts/statistics
   * Get conflict statistics
   */
  router.get('/statistics', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const statistics = await conflictResolutionService.getConflictStatistics();

      res.json({
        success: true,
        data: statistics
      });
    } catch (error) {
      next(error);
    }
  });

  /**
   * GET /conflicts/:id
   * Get a specific conflict by ID
   */
  router.get('/:id', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      const conflict = await conflictResolutionService.getConflictById(id);

      if (!conflict) {
        return res.status(404).json({
          success: false,
          error: 'Conflict not found'
        });
      }

      res.json({
        success: true,
        data: conflict
      });
    } catch (error) {
      next(error);
    }
  });

  /**
   * GET /conflicts/:id/audit-log
   * Get audit log for a specific conflict
   */
  router.get('/:id/audit-log', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;

      const auditLog = await conflictResolutionService.getConflictAuditLog(id);

      res.json({
        success: true,
        data: auditLog
      });
    } catch (error) {
      next(error);
    }
  });

  /**
   * POST /conflicts/:id/resolve
   * Resolve a conflict
   */
  router.post('/:id/resolve', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const {
        resolutionStrategy,
        fieldResolutions,
        resolvedBy,
        notes
      } = req.body;

      // Validate required fields
      if (!resolutionStrategy) {
        throw new ValidationError('Resolution strategy is required');
      }

      if (!['hygraph_wins', 'supabase_wins', 'merge', 'manual'].includes(resolutionStrategy)) {
        throw new ValidationError('Invalid resolution strategy');
      }

      if (!resolvedBy) {
        throw new ValidationError('resolvedBy is required');
      }

      if (resolutionStrategy === 'manual' && !fieldResolutions) {
        throw new ValidationError('Field resolutions are required for manual strategy');
      }

      // Get client info from request
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.get('user-agent');

      const result = await conflictResolutionService.resolveConflict({
        conflictId: id,
        resolutionStrategy,
        fieldResolutions,
        resolvedBy,
        notes,
        ipAddress,
        userAgent
      });

      if (result.success) {
        res.json({
          success: true,
          message: 'Conflict resolved successfully',
          data: result.resolvedData
        });
      } else {
        res.status(400).json({
          success: false,
          error: result.error
        });
      }
    } catch (error) {
      next(error);
    }
  });

  /**
   * POST /conflicts/:id/reject
   * Reject a conflict resolution
   */
  router.post('/:id/reject', async (req: Request, res: Response, next: NextFunction) => {
    try {
      const { id } = req.params;
      const { rejectedBy, reason } = req.body;

      // Validate required fields
      if (!rejectedBy) {
        throw new ValidationError('rejectedBy is required');
      }

      if (!reason) {
        throw new ValidationError('Rejection reason is required');
      }

      // Get client info from request
      const ipAddress = req.ip || req.socket.remoteAddress;
      const userAgent = req.get('user-agent');

      await conflictResolutionService.rejectConflict(
        id,
        rejectedBy,
        reason,
        ipAddress,
        userAgent
      );

      res.json({
        success: true,
        message: 'Conflict rejected successfully'
      });
    } catch (error) {
      next(error);
    }
  });

  return router;
}
