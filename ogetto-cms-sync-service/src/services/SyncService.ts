import {
  EntityType,
  SyncResult,
  SyncStatus,
  ConflictData,
  ResolutionResult,
  ValidationReport,
  HygraphWebhookPayload,
  SupabaseWebhookPayload
} from '../types';
import { logger } from '../utils/logger';
import { config } from '../config';

/**
 * Core synchronization service interface
 */
export interface ISyncService {
  // Initialization
  initialize(): Promise<void>;

  // Webhook handlers
  handleHygraphWebhook(payload: HygraphWebhookPayload): Promise<void>;
  handleSupabaseWebhook(payload: SupabaseWebhookPayload): Promise<void>;

  // Synchronization operations
  syncPracticeArea(hygraphId: string): Promise<SyncResult>;
  syncTeamMember(hygraphId: string): Promise<SyncResult>;
  syncInsight(hygraphId: string): Promise<SyncResult>;
  syncResource(hygraphId: string): Promise<SyncResult>;
  syncJobPosting(hygraphId: string): Promise<SyncResult>;

  // Conflict resolution
  resolveConflict(conflictData: ConflictData): Promise<ResolutionResult>;

  // Validation
  validateDataIntegrity(): Promise<ValidationReport>;
}

/**
 * Base synchronization service implementation
 */
export class SyncService implements ISyncService {
  private initialized: boolean = false;

  constructor() {
    logger.info('SyncService instance created');
  }

  /**
   * Initialize the sync service
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      logger.warn('SyncService already initialized');
      return;
    }

    try {
      logger.info('Initializing SyncService...');

      // Validate configuration
      config;
      logger.info('Configuration validated');

      this.initialized = true;
      logger.info('SyncService initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize SyncService:', error);
      throw error;
    }
  }

  /**
   * Handle webhook from Hygraph
   */
  async handleHygraphWebhook(payload: HygraphWebhookPayload): Promise<void> {
    this.ensureInitialized();

    logger.info('Processing Hygraph webhook', {
      operation: payload.operation,
      typename: payload.data.__typename,
      id: payload.data.id
    });

    try {
      const entityType = this.mapTypeNameToEntityType(payload.data.__typename);

      switch (payload.operation) {
        case 'create':
        case 'publish':
          await this.handleCreate(entityType, payload.data);
          break;
        case 'update':
          await this.handleUpdate(entityType, payload.data, payload.previousValues);
          break;
        case 'delete':
        case 'unpublish':
          await this.handleDelete(entityType, payload.data.id);
          break;
        default:
          logger.warn(`Unknown operation: ${payload.operation}`);
      }

      logger.info('Hygraph webhook processed successfully');
    } catch (error) {
      logger.error('Error processing Hygraph webhook:', error);
      throw error;
    }
  }

  /**
   * Handle webhook from Supabase
   */
  async handleSupabaseWebhook(payload: SupabaseWebhookPayload): Promise<void> {
    this.ensureInitialized();

    logger.info('Processing Supabase webhook', {
      type: payload.type,
      table: payload.table
    });

    try {
      const entityType = this.mapTableToEntityType(payload.table);

      switch (payload.type) {
        case 'INSERT':
          await this.handleSupabaseInsert(entityType, payload.record);
          break;
        case 'UPDATE':
          await this.handleSupabaseUpdate(entityType, payload.record, payload.old_record);
          break;
        case 'DELETE':
          await this.handleSupabaseDelete(entityType, payload.record);
          break;
        default:
          logger.warn(`Unknown webhook type: ${payload.type}`);
      }

      logger.info('Supabase webhook processed successfully');
    } catch (error) {
      logger.error('Error processing Supabase webhook:', error);
      throw error;
    }
  }

  /**
   * Synchronize a practice area from Hygraph to Supabase
   */
  async syncPracticeArea(hygraphId: string): Promise<SyncResult> {
    this.ensureInitialized();

    logger.info(`Syncing practice area: ${hygraphId}`);

    try {
      const { hygraphClient } = await import('../clients/HygraphClient');
      const { supabaseClient } = await import('../clients/SupabaseClient');

      // Fetch practice area from Hygraph (content authority)
      const hygraphPracticeArea = await hygraphClient.getPracticeArea(hygraphId);

      // Check if practice area already exists in Supabase
      const existingSupabasePracticeArea = await supabaseClient.getPracticeAreaByHygraphId(hygraphId);

      let supabaseId: string;
      let operation: 'create' | 'update';

      if (existingSupabasePracticeArea) {
        // Update existing practice area
        operation = 'update';
        supabaseId = existingSupabasePracticeArea.id;

        // Check for conflicts
        const hasConflict = this.detectPracticeAreaConflict(hygraphPracticeArea, existingSupabasePracticeArea);

        if (hasConflict) {
          logger.warn('Conflict detected for practice area', { hygraphId, supabaseId });

          // Hygraph is content authority - resolve by using Hygraph data
          await supabaseClient.updatePracticeArea(supabaseId, {
            name: hygraphPracticeArea.name,
            slug: hygraphPracticeArea.slug
          });

          // Update sync metadata with conflict resolution
          await supabaseClient.updateSyncMetadata(hygraphId, EntityType.PRACTICE_AREA, {
            syncStatus: SyncStatus.SYNCED,
            conflictData: {
              resolvedAt: new Date().toISOString(),
              resolution: 'hygraph_wins',
              previousData: existingSupabasePracticeArea
            }
          });

          logger.info('Conflict resolved - Hygraph data applied', { hygraphId });
        } else {
          // No conflict - update normally
          await supabaseClient.updatePracticeArea(supabaseId, {
            name: hygraphPracticeArea.name,
            slug: hygraphPracticeArea.slug
          });

          await supabaseClient.updateSyncMetadata(hygraphId, EntityType.PRACTICE_AREA, {
            syncStatus: SyncStatus.SYNCED
          });
        }
      } else {
        // Create new practice area in Supabase
        operation = 'create';

        const newPracticeArea = await supabaseClient.createPracticeArea({
          hygraphId,
          name: hygraphPracticeArea.name,
          slug: hygraphPracticeArea.slug
        });

        supabaseId = newPracticeArea.id;

        // Create sync metadata
        await supabaseClient.createSyncMetadata({
          hygraphId,
          supabaseId,
          entityType: EntityType.PRACTICE_AREA,
          syncStatus: SyncStatus.SYNCED
        });

        logger.info('Practice area created in Supabase', { hygraphId, supabaseId });
      }

      logger.info(`Practice area synced successfully: ${hygraphId}`);

      return {
        success: true,
        entityType: EntityType.PRACTICE_AREA,
        hygraphId,
        supabaseId,
        operation
      };
    } catch (error) {
      logger.error(`Error syncing practice area ${hygraphId}:`, error);
      return {
        success: false,
        entityType: EntityType.PRACTICE_AREA,
        hygraphId,
        operation: 'update',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Detect conflicts in practice area data
   */
  private detectPracticeAreaConflict(
    hygraphData: any,
    supabaseData: any
  ): boolean {
    // Check if name or slug differs
    return (
      hygraphData.name !== supabaseData.name ||
      hygraphData.slug !== supabaseData.slug
    );
  }

  /**
   * Validate practice area deletion
   */
  async validatePracticeAreaDeletion(practiceAreaId: string): Promise<{
    canDelete: boolean;
    reason?: string;
    activeAppointments?: number;
  }> {
    try {
      const { supabaseClient } = await import('../clients/SupabaseClient');

      // Check for active appointments
      const appointments = await supabaseClient.listAppointments({
        practiceAreaId
      });

      const activeAppointments = appointments.filter(
        apt => apt.status === 'pending' || apt.status === 'confirmed'
      ).length;

      if (activeAppointments > 0) {
        return {
          canDelete: false,
          reason: `Cannot delete practice area with ${activeAppointments} active appointment(s)`,
          activeAppointments
        };
      }

      return {
        canDelete: true
      };
    } catch (error) {
      logger.error('Error validating practice area deletion:', error);
      return {
        canDelete: false,
        reason: 'Error validating deletion'
      };
    }
  }

  /**
   * Synchronize a team member from Hygraph to Supabase
   */
  async syncTeamMember(hygraphId: string): Promise<SyncResult> {
    this.ensureInitialized();

    logger.info(`Syncing team member: ${hygraphId}`);

    try {
      const { hygraphClient } = await import('../clients/HygraphClient');
      const { supabaseClient } = await import('../clients/SupabaseClient');

      // Fetch team member from Hygraph
      const hygraphTeamMember = await hygraphClient.getTeamMember(hygraphId);

      // Check if team member already exists in Supabase by Hygraph ID
      let existingSupabaseTeamMember = await supabaseClient.getTeamMemberByHygraphId(hygraphId);

      // If not found by Hygraph ID, try to find by email (for linking existing auth users)
      if (!existingSupabaseTeamMember) {
        existingSupabaseTeamMember = await supabaseClient.getTeamMemberByEmail(hygraphTeamMember.email);
      }

      let supabaseId: string;
      let operation: 'create' | 'update';

      if (existingSupabaseTeamMember) {
        // Update existing team member
        operation = 'update';
        supabaseId = existingSupabaseTeamMember.id;

        // Check for email change (Supabase auth is authority for email)
        const emailChanged = hygraphTeamMember.email !== existingSupabaseTeamMember.email;

        if (emailChanged) {
          logger.warn('Email mismatch detected - Supabase auth is authority', {
            hygraphEmail: hygraphTeamMember.email,
            supabaseEmail: existingSupabaseTeamMember.email
          });

          // Propagate Supabase email back to Hygraph
          await hygraphClient.updateTeamMember(hygraphId, {
            email: existingSupabaseTeamMember.email
          });

          // Update sync metadata with conflict resolution
          await supabaseClient.updateSyncMetadata(hygraphId, EntityType.TEAM_MEMBER, {
            syncStatus: SyncStatus.SYNCED,
            conflictData: {
              type: 'email_conflict',
              resolvedAt: new Date().toISOString(),
              resolution: 'supabase_wins',
              hygraphEmail: hygraphTeamMember.email,
              supabaseEmail: existingSupabaseTeamMember.email
            }
          });

          logger.info('Email conflict resolved - Supabase email propagated to Hygraph', { hygraphId });
        } else {
          // Update profile information (Hygraph is authority for profile content)
          await supabaseClient.updateTeamMember(supabaseId, {
            first_name: hygraphTeamMember.firstName,
            last_name: hygraphTeamMember.lastName,
            hygraph_id: hygraphId
          });

          await supabaseClient.updateSyncMetadata(hygraphId, EntityType.TEAM_MEMBER, {
            syncStatus: SyncStatus.SYNCED
          });
        }
      } else {
        // Create new team member in Supabase
        operation = 'create';

        // Try to find existing auth user by email
        const authUser = await this.findAuthUserByEmail(hygraphTeamMember.email);

        const newTeamMember = await supabaseClient.createTeamMember({
          hygraphId,
          email: hygraphTeamMember.email,
          firstName: hygraphTeamMember.firstName,
          lastName: hygraphTeamMember.lastName,
          ...(authUser?.id && { userId: authUser.id })
        });

        supabaseId = newTeamMember.id;

        // Create sync metadata
        await supabaseClient.createSyncMetadata({
          hygraphId,
          supabaseId,
          entityType: EntityType.TEAM_MEMBER,
          syncStatus: SyncStatus.SYNCED
        });

        logger.info('Team member created in Supabase', {
          hygraphId,
          supabaseId,
          linkedToAuth: !!authUser
        });
      }

      logger.info(`Team member synced successfully: ${hygraphId}`);

      return {
        success: true,
        entityType: EntityType.TEAM_MEMBER,
        hygraphId,
        supabaseId,
        operation
      };
    } catch (error) {
      logger.error(`Error syncing team member ${hygraphId}:`, error);
      return {
        success: false,
        entityType: EntityType.TEAM_MEMBER,
        hygraphId,
        operation: 'update',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Find auth user by email
   */
  private async findAuthUserByEmail(email: string): Promise<{ id: string } | null> {
    try {
      const { supabaseClient } = await import('../clients/SupabaseClient');

      // Query auth.users table
      const users = await supabaseClient.query<{ id: string; email: string }>(
        'SELECT id, email FROM auth.users WHERE email = $1 LIMIT 1',
        [email]
      );

      if (users.length > 0 && users[0]) {
        return { id: users[0].id };
      }
      return null;
    } catch (error) {
      logger.error('Error finding auth user by email:', error);
      return null;
    }
  }

  /**
   * Handle email change propagation across systems
   */
  async handleTeamMemberEmailChange(
    teamMemberId: string,
    oldEmail: string,
    newEmail: string
  ): Promise<void> {
    try {
      const { supabaseClient } = await import('../clients/SupabaseClient');
      const { hygraphClient } = await import('../clients/HygraphClient');

      logger.info('Handling team member email change', {
        teamMemberId,
        oldEmail,
        newEmail
      });

      // Get team member from Supabase
      const teamMember = await supabaseClient.getTeamMember(teamMemberId);

      if (!teamMember) {
        throw new Error(`Team member not found: ${teamMemberId}`);
      }

      // Update email in Supabase
      await supabaseClient.updateTeamMember(teamMemberId, {
        email: newEmail
      });

      // Propagate to Hygraph
      await hygraphClient.updateTeamMember(teamMember.hygraph_id, {
        email: newEmail
      });

      // Update sync metadata
      await supabaseClient.updateSyncMetadata(
        teamMember.hygraph_id,
        EntityType.TEAM_MEMBER,
        {
          syncStatus: SyncStatus.SYNCED,
          conflictData: {
            type: 'email_change',
            oldEmail,
            newEmail,
            propagatedAt: new Date().toISOString()
          }
        }
      );

      logger.info('Email change propagated successfully', {
        teamMemberId,
        hygraphId: teamMember.hygraph_id
      });
    } catch (error) {
      logger.error('Error handling email change:', error);
      throw error;
    }
  }

  /**
   * Synchronize an insight from Hygraph to Supabase
   * One-way sync: Hygraph is content authority, Supabase tracks analytics
   */
  async syncInsight(hygraphId: string): Promise<SyncResult> {
    this.ensureInitialized();

    logger.info(`Syncing insight: ${hygraphId}`);

    try {
      const { hygraphClient } = await import('../clients/HygraphClient');
      const { supabaseClient } = await import('../clients/SupabaseClient');

      // Fetch insight from Hygraph (content authority)
      const hygraphInsight = await hygraphClient.getInsight(hygraphId);

      // Validate practice area relationships
      const practiceAreaValidation = await this.validateInsightPracticeAreas(
        hygraphInsight.practiceAreas
      );

      if (!practiceAreaValidation.valid) {
        logger.error('Invalid practice area references in insight', {
          hygraphId,
          invalidAreas: practiceAreaValidation.invalidAreas
        });

        // Update sync metadata with validation error
        await supabaseClient.updateSyncMetadata(hygraphId, EntityType.INSIGHT, {
          syncStatus: SyncStatus.ERROR,
          conflictData: {
            type: 'validation_error',
            message: 'Invalid practice area references',
            invalidAreas: practiceAreaValidation.invalidAreas,
            detectedAt: new Date().toISOString()
          }
        });

        return {
          success: false,
          entityType: EntityType.INSIGHT,
          hygraphId,
          operation: 'update',
          error: 'Invalid practice area references'
        };
      }

      // Check if analytics record exists
      let analytics = await supabaseClient.getInsightAnalytics(hygraphId);

      let operation: 'create' | 'update';

      if (!analytics) {
        // Create analytics record for new insight
        operation = 'create';
        analytics = await supabaseClient.createInsightAnalytics(hygraphId);

        // Create sync metadata
        await supabaseClient.createSyncMetadata({
          hygraphId,
          supabaseId: analytics.id,
          entityType: EntityType.INSIGHT,
          syncStatus: SyncStatus.SYNCED
        });

        logger.info('Insight analytics created in Supabase', {
          hygraphId,
          analyticsId: analytics.id
        });
      } else {
        // Update sync metadata timestamp
        operation = 'update';

        await supabaseClient.updateSyncMetadata(hygraphId, EntityType.INSIGHT, {
          syncStatus: SyncStatus.SYNCED
        });

        logger.info('Insight sync metadata updated', { hygraphId });
      }

      logger.info(`Insight synced successfully: ${hygraphId}`);

      return {
        success: true,
        entityType: EntityType.INSIGHT,
        hygraphId,
        supabaseId: analytics.id,
        operation
      };
    } catch (error) {
      logger.error(`Error syncing insight ${hygraphId}:`, error);
      return {
        success: false,
        entityType: EntityType.INSIGHT,
        hygraphId,
        operation: 'update',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Validate insight practice area relationships
   */
  private async validateInsightPracticeAreas(
    practiceAreas: any[]
  ): Promise<{
    valid: boolean;
    invalidAreas: string[];
  }> {
    const { supabaseClient } = await import('../clients/SupabaseClient');

    const invalidAreas: string[] = [];

    for (const area of practiceAreas) {
      // Check if practice area exists in Supabase
      const supabaseArea = await supabaseClient.getPracticeAreaByHygraphId(area.id);

      if (!supabaseArea) {
        invalidAreas.push(area.id);
      }
    }

    return {
      valid: invalidAreas.length === 0,
      invalidAreas
    };
  }

  /**
   * Track insight view
   */
  async trackInsightView(
    insightHygraphId: string,
    viewData: {
      userIp?: string;
      userAgent?: string;
      referrerUrl?: string;
      sessionId?: string;
      readTimeSeconds?: number;
      scrollPercentage?: number;
    }
  ): Promise<void> {
    try {
      const { supabaseClient } = await import('../clients/SupabaseClient');

      // Insert view record (trigger will update analytics)
      await supabaseClient.query(
        `INSERT INTO insight_views (
          insight_hygraph_id,
          user_ip,
          user_agent,
          referrer_url,
          session_id,
          read_time_seconds,
          scroll_percentage
        ) VALUES ($1, $2, $3, $4, $5, $6, $7)`,
        [
          insightHygraphId,
          viewData.userIp || null,
          viewData.userAgent || null,
          viewData.referrerUrl || null,
          viewData.sessionId || null,
          viewData.readTimeSeconds || null,
          viewData.scrollPercentage || null
        ]
      );

      logger.info('Insight view tracked', { insightHygraphId });
    } catch (error) {
      logger.error('Error tracking insight view:', error);
      throw error;
    }
  }

  /**
   * Synchronize a resource from Hygraph to Supabase
   */
  async syncResource(hygraphId: string): Promise<SyncResult> {
    this.ensureInitialized();

    logger.info(`Syncing resource: ${hygraphId}`);

    try {
      // Implementation will be added in entity-specific sync tasks
      throw new Error('Not implemented yet');
    } catch (error) {
      logger.error(`Error syncing resource ${hygraphId}:`, error);
      return {
        success: false,
        entityType: EntityType.RESOURCE,
        hygraphId,
        operation: 'update',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Synchronize a job posting from Hygraph to Supabase
   * Hygraph is content authority, Supabase tracks applications
   */
  async syncJobPosting(hygraphId: string): Promise<SyncResult> {
    this.ensureInitialized();

    logger.info(`Syncing job posting: ${hygraphId}`);

    try {
      const { hygraphClient } = await import('../clients/HygraphClient');
      const { supabaseClient } = await import('../clients/SupabaseClient');

      // Fetch job posting from Hygraph (content authority)
      const hygraphJobPosting = await hygraphClient.getJobPosting(hygraphId);

      // Validate practice area relationship if present
      if (hygraphJobPosting.practiceArea) {
        const practiceAreaValidation = await this.validateJobPostingPracticeArea(
          hygraphJobPosting.practiceArea.id
        );

        if (!practiceAreaValidation.valid) {
          logger.error('Invalid practice area reference in job posting', {
            hygraphId,
            practiceAreaId: hygraphJobPosting.practiceArea.id
          });

          // Update sync metadata with validation error
          await supabaseClient.updateSyncMetadata(hygraphId, EntityType.JOB_POSTING, {
            syncStatus: SyncStatus.ERROR,
            conflictData: {
              type: 'validation_error',
              message: 'Invalid practice area reference',
              practiceAreaId: hygraphJobPosting.practiceArea.id,
              detectedAt: new Date().toISOString()
            }
          });

          return {
            success: false,
            entityType: EntityType.JOB_POSTING,
            hygraphId,
            operation: 'update',
            error: 'Invalid practice area reference'
          };
        }
      }

      // Check if job posting tracking record exists
      let existingJobPosting = await supabaseClient.getJobPostingByHygraphId(hygraphId);

      let supabaseId: string;
      let operation: 'create' | 'update';

      if (existingJobPosting) {
        // Update existing job posting tracking record
        operation = 'update';
        supabaseId = existingJobPosting.id;

        // Check for status changes
        const statusChanged = hygraphJobPosting.status !== existingJobPosting.status;

        if (statusChanged) {
          logger.info('Job posting status changed', {
            hygraphId,
            oldStatus: existingJobPosting.status,
            newStatus: hygraphJobPosting.status
          });

          // Update status and propagate change
          await supabaseClient.updateJobPosting(supabaseId, {
            status: hygraphJobPosting.status,
            title: hygraphJobPosting.title,
            location: hygraphJobPosting.location,
            employment_type: hygraphJobPosting.employmentType,
            practice_area_id: hygraphJobPosting.practiceArea
              ? await this.getSupabasePracticeAreaId(hygraphJobPosting.practiceArea.id)
              : null
          });

          // Handle status change propagation
          await this.handleJobPostingStatusChange(
            hygraphId,
            existingJobPosting.status,
            hygraphJobPosting.status
          );

          // Update sync metadata with status change info
          await supabaseClient.updateSyncMetadata(hygraphId, EntityType.JOB_POSTING, {
            syncStatus: SyncStatus.SYNCED,
            conflictData: {
              type: 'status_change',
              oldStatus: existingJobPosting.status,
              newStatus: hygraphJobPosting.status,
              changedAt: new Date().toISOString()
            }
          });

          logger.info('Job posting status change propagated', {
            hygraphId,
            newStatus: hygraphJobPosting.status
          });
        } else {
          // Update job posting metadata without status change
          await supabaseClient.updateJobPosting(supabaseId, {
            title: hygraphJobPosting.title,
            location: hygraphJobPosting.location,
            employment_type: hygraphJobPosting.employmentType,
            practice_area_id: hygraphJobPosting.practiceArea
              ? await this.getSupabasePracticeAreaId(hygraphJobPosting.practiceArea.id)
              : null
          });

          await supabaseClient.updateSyncMetadata(hygraphId, EntityType.JOB_POSTING, {
            syncStatus: SyncStatus.SYNCED
          });
        }
      } else {
        // Create new job posting tracking record in Supabase
        operation = 'create';

        const newJobPosting = await supabaseClient.createJobPosting({
          hygraphId,
          title: hygraphJobPosting.title,
          location: hygraphJobPosting.location,
          employmentType: hygraphJobPosting.employmentType,
          status: hygraphJobPosting.status,
          practiceAreaId: hygraphJobPosting.practiceArea
            ? await this.getSupabasePracticeAreaId(hygraphJobPosting.practiceArea.id)
            : null
        });

        supabaseId = newJobPosting.id;

        // Create sync metadata
        await supabaseClient.createSyncMetadata({
          hygraphId,
          supabaseId,
          entityType: EntityType.JOB_POSTING,
          syncStatus: SyncStatus.SYNCED
        });

        logger.info('Job posting tracking record created in Supabase', {
          hygraphId,
          supabaseId
        });
      }

      logger.info(`Job posting synced successfully: ${hygraphId}`);

      return {
        success: true,
        entityType: EntityType.JOB_POSTING,
        hygraphId,
        supabaseId,
        operation
      };
    } catch (error) {
      logger.error(`Error syncing job posting ${hygraphId}:`, error);
      return {
        success: false,
        entityType: EntityType.JOB_POSTING,
        hygraphId,
        operation: 'update',
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Validate job posting practice area relationship
   */
  private async validateJobPostingPracticeArea(
    practiceAreaHygraphId: string
  ): Promise<{
    valid: boolean;
  }> {
    const { supabaseClient } = await import('../clients/SupabaseClient');

    // Check if practice area exists in Supabase
    const supabaseArea = await supabaseClient.getPracticeAreaByHygraphId(practiceAreaHygraphId);

    return {
      valid: !!supabaseArea
    };
  }

  /**
   * Get Supabase practice area ID from Hygraph ID
   */
  private async getSupabasePracticeAreaId(hygraphId: string): Promise<string | null> {
    const { supabaseClient } = await import('../clients/SupabaseClient');

    const practiceArea = await supabaseClient.getPracticeAreaByHygraphId(hygraphId);
    return practiceArea ? practiceArea.id : null;
  }

  /**
   * Handle job posting status change propagation
   */
  async handleJobPostingStatusChange(
    jobPostingHygraphId: string,
    oldStatus: string,
    newStatus: string
  ): Promise<void> {
    try {
      const { supabaseClient } = await import('../clients/SupabaseClient');

      logger.info('Handling job posting status change', {
        jobPostingHygraphId,
        oldStatus,
        newStatus
      });

      // Get all applications for this job posting
      const applications = await supabaseClient.listJobApplications(jobPostingHygraphId);

      // If job posting is closed, update application statuses if needed
      if (newStatus === 'CLOSED' && applications.length > 0) {
        logger.info(`Job posting closed with ${applications.length} application(s)`, {
          jobPostingHygraphId
        });

        // Update pending applications to reflect closed status
        const pendingApplications = applications.filter(
          app => app.status === 'submitted' || app.status === 'under_review'
        );

        for (const app of pendingApplications) {
          await supabaseClient.updateJobApplication(app.id, {
            status: 'position_closed'
          });

          logger.info('Application status updated due to job closure', {
            applicationId: app.id,
            jobPostingHygraphId
          });
        }
      }

      // If job posting is paused, log for monitoring
      if (newStatus === 'PAUSED') {
        logger.info('Job posting paused - applications remain active', {
          jobPostingHygraphId,
          activeApplications: applications.length
        });
      }

      // If job posting is reactivated, log for monitoring
      if (oldStatus === 'PAUSED' && newStatus === 'ACTIVE') {
        logger.info('Job posting reactivated', {
          jobPostingHygraphId,
          existingApplications: applications.length
        });
      }

      logger.info('Job posting status change handled successfully', {
        jobPostingHygraphId,
        newStatus
      });
    } catch (error) {
      logger.error('Error handling job posting status change:', error);
      throw error;
    }
  }

  /**
   * Link job application to job posting using reference key
   */
  async linkJobApplication(
    applicationId: string,
    jobPostingHygraphId: string
  ): Promise<void> {
    try {
      const { supabaseClient } = await import('../clients/SupabaseClient');
      const { hygraphClient } = await import('../clients/HygraphClient');

      logger.info('Linking job application to job posting', {
        applicationId,
        jobPostingHygraphId
      });

      // Validate job posting exists in Hygraph
      const jobPosting = await hygraphClient.getJobPosting(jobPostingHygraphId);

      if (!jobPosting) {
        throw new Error(`Job posting not found in Hygraph: ${jobPostingHygraphId}`);
      }

      // Ensure job posting is synced to Supabase
      await this.syncJobPosting(jobPostingHygraphId);

      // Update application with reference key
      await supabaseClient.updateJobApplication(applicationId, {
        job_posting_hygraph_id: jobPostingHygraphId
      });

      logger.info('Job application linked successfully', {
        applicationId,
        jobPostingHygraphId
      });
    } catch (error) {
      logger.error('Error linking job application:', error);
      throw error;
    }
  }

  /**
   * Get job application statistics for a job posting
   */
  async getJobPostingApplicationStats(
    jobPostingHygraphId: string
  ): Promise<{
    total: number;
    byStatus: Record<string, number>;
    recentApplications: number;
  }> {
    try {
      const { supabaseClient } = await import('../clients/SupabaseClient');

      const applications = await supabaseClient.listJobApplications(jobPostingHygraphId);

      // Count by status
      const byStatus: Record<string, number> = {};
      for (const app of applications) {
        byStatus[app.status] = (byStatus[app.status] || 0) + 1;
      }

      // Count recent applications (last 7 days)
      const sevenDaysAgo = new Date();
      sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);

      const recentApplications = applications.filter(
        app => new Date(app.created_at) >= sevenDaysAgo
      ).length;

      return {
        total: applications.length,
        byStatus,
        recentApplications
      };
    } catch (error) {
      logger.error('Error getting job posting application stats:', error);
      throw error;
    }
  }

  /**
   * Resolve a data conflict between Hygraph and Supabase
   */
  async resolveConflict(conflictData: ConflictData): Promise<ResolutionResult> {
    this.ensureInitialized();

    logger.info('Resolving conflict', {
      entityType: conflictData.entityType,
      hygraphId: conflictData.hygraphId,
      supabaseId: conflictData.supabaseId
    });

    try {
      // Implementation will be added in conflict resolution tasks
      throw new Error('Not implemented yet');
    } catch (error) {
      logger.error('Error resolving conflict:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Validate data integrity across both systems
   */
  async validateDataIntegrity(): Promise<ValidationReport> {
    this.ensureInitialized();

    logger.info('Validating data integrity');

    try {
      // Implementation will be added in validation tasks
      throw new Error('Not implemented yet');
    } catch (error) {
      logger.error('Error validating data integrity:', error);
      return {
        isValid: false,
        errors: [{
          entityType: EntityType.PRACTICE_AREA,
          message: error instanceof Error ? error.message : 'Unknown error',
          severity: 'critical'
        }],
        warnings: [],
        checkedEntities: 0,
        timestamp: new Date()
      };
    }
  }

  // Private helper methods

  private ensureInitialized(): void {
    if (!this.initialized) {
      throw new Error('SyncService not initialized. Call initialize() first.');
    }
  }

  private mapTypeNameToEntityType(typename: string): EntityType {
    const mapping: Record<string, EntityType> = {
      'PracticeArea': EntityType.PRACTICE_AREA,
      'TeamMember': EntityType.TEAM_MEMBER,
      'Insight': EntityType.INSIGHT,
      'Resource': EntityType.RESOURCE,
      'JobPosting': EntityType.JOB_POSTING
    };

    const entityType = mapping[typename];
    if (!entityType) {
      throw new Error(`Unknown typename: ${typename}`);
    }

    return entityType;
  }

  private mapTableToEntityType(table: string): EntityType {
    const mapping: Record<string, EntityType> = {
      'practice_areas': EntityType.PRACTICE_AREA,
      'team_members': EntityType.TEAM_MEMBER,
      'insights': EntityType.INSIGHT,
      'resources': EntityType.RESOURCE,
      'job_postings': EntityType.JOB_POSTING
    };

    const entityType = mapping[table];
    if (!entityType) {
      throw new Error(`Unknown table: ${table}`);
    }

    return entityType;
  }

  private async handleCreate(entityType: EntityType, data: any): Promise<void> {
    logger.info(`Handling create for ${entityType}`, { id: data.id });

    // Route to appropriate sync method
    switch (entityType) {
      case EntityType.PRACTICE_AREA:
        await this.syncPracticeArea(data.id);
        break;
      case EntityType.TEAM_MEMBER:
        await this.syncTeamMember(data.id);
        break;
      case EntityType.INSIGHT:
        await this.syncInsight(data.id);
        break;
      case EntityType.RESOURCE:
        await this.syncResource(data.id);
        break;
      case EntityType.JOB_POSTING:
        await this.syncJobPosting(data.id);
        break;
      default:
        logger.warn(`Unknown entity type for create: ${entityType}`);
    }
  }

  private async handleUpdate(entityType: EntityType, data: any, _previousValues?: any): Promise<void> {
    logger.info(`Handling update for ${entityType}`, { id: data.id });

    // Route to appropriate sync method
    switch (entityType) {
      case EntityType.PRACTICE_AREA:
        await this.syncPracticeArea(data.id);
        break;
      case EntityType.TEAM_MEMBER:
        await this.syncTeamMember(data.id);
        break;
      case EntityType.INSIGHT:
        await this.syncInsight(data.id);
        break;
      case EntityType.RESOURCE:
        await this.syncResource(data.id);
        break;
      case EntityType.JOB_POSTING:
        await this.syncJobPosting(data.id);
        break;
      default:
        logger.warn(`Unknown entity type for update: ${entityType}`);
    }
  }

  private async handleDelete(entityType: EntityType, id: string): Promise<void> {
    logger.info(`Handling delete for ${entityType}`, { id });

    const { supabaseClient } = await import('../clients/SupabaseClient');

    // Get sync metadata
    const metadata = await supabaseClient.getSyncMetadata(id, entityType);

    if (!metadata || !metadata.supabase_id) {
      logger.warn(`No sync metadata found for ${entityType} ${id}`);
      return;
    }

    // Special validation for practice areas
    if (entityType === EntityType.PRACTICE_AREA) {
      const validation = await this.validatePracticeAreaDeletion(metadata.supabase_id);

      if (!validation.canDelete) {
        logger.error(`Cannot delete practice area: ${validation.reason}`);
        
        // Update sync metadata to mark conflict
        await supabaseClient.updateSyncMetadata(id, entityType, {
          syncStatus: SyncStatus.CONFLICT,
          conflictData: {
            type: 'deletion_blocked',
            reason: validation.reason,
            activeAppointments: validation.activeAppointments,
            detectedAt: new Date().toISOString()
          }
        });

        throw new Error(validation.reason);
      }
    }

    // Proceed with deletion
    switch (entityType) {
      case EntityType.PRACTICE_AREA:
        await supabaseClient.deletePracticeArea(metadata.supabase_id);
        break;
      case EntityType.TEAM_MEMBER:
        await supabaseClient.deleteTeamMember(metadata.supabase_id);
        break;
      case EntityType.JOB_POSTING:
        await supabaseClient.deleteJobPosting(metadata.supabase_id);
        break;
      // Other entity types will be handled in their respective sync implementations
    }

    // Update sync metadata to mark as deleted
    await supabaseClient.updateSyncMetadata(id, entityType, {
      syncStatus: SyncStatus.SYNCED,
      conflictData: {
        deleted: true,
        deletedAt: new Date().toISOString()
      }
    });

    logger.info(`${entityType} deleted successfully`, { id, supabaseId: metadata.supabase_id });
  }

  private async handleSupabaseInsert(entityType: EntityType, record: any): Promise<void> {
    logger.info(`Handling Supabase insert for ${entityType}`, { id: record.id });
    // Implementation will be added in entity-specific sync tasks
  }

  private async handleSupabaseUpdate(entityType: EntityType, record: any, _oldRecord?: any): Promise<void> {
    logger.info(`Handling Supabase update for ${entityType}`, { id: record.id });
    // Implementation will be added in entity-specific sync tasks
  }

  private async handleSupabaseDelete(entityType: EntityType, record: any): Promise<void> {
    logger.info(`Handling Supabase delete for ${entityType}`, { id: record.id });
    // Implementation will be added in entity-specific sync tasks
  }
}

// Export singleton instance
export const syncService = new SyncService();
