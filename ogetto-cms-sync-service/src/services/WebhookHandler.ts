import { logger } from '../utils/logger';
import { AppError } from '../utils/errors';
import {
  HygraphWebhookPayload,
  SupabaseWebhookPayload,
  EntityType,
  SyncJobData
} from '../types';
import { SyncService } from './SyncService';

/**
 * Webhook event interface for internal processing
 */
interface WebhookEvent {
  id: string;
  source: 'hygraph' | 'supabase';
  entityType: EntityType;
  operation: string;
  entityId: string;
  payload: any;
  timestamp: Date;
}

/**
 * Webhook handler service
 * Processes incoming webhooks and routes them to appropriate sync handlers
 */
// Forward declaration to avoid circular dependency
interface IQueueService {
  addSyncJob(data: SyncJobData): Promise<any>;
  getQueueStatus(): Promise<any>;
}

export class WebhookHandler {
  private queueService: IQueueService;
  private processedEvents: Set<string>;

  constructor(_syncService: SyncService, queueService: IQueueService) {
    this.queueService = queueService;
    this.processedEvents = new Set();

    // Clean up old processed events periodically
    setInterval(() => this.cleanupProcessedEvents(), 300000); // Every 5 minutes
  }

  /**
   * Handle Hygraph webhook
   */
  async handleHygraphWebhook(payload: HygraphWebhookPayload): Promise<void> {
    try {
      logger.info('Processing Hygraph webhook', {
        operation: payload.operation,
        typename: payload.data.__typename,
        id: payload.data.id
      });

      // Parse the webhook payload
      const event = this.parseHygraphPayload(payload);

      // Check for duplicate events
      if (this.isDuplicateEvent(event)) {
        logger.debug('Duplicate Hygraph webhook event detected, skipping', {
          eventId: event.id
        });
        return;
      }

      // Mark event as processed
      this.markEventProcessed(event);

      // Route to appropriate handler based on entity type
      await this.routeEvent(event);

      logger.info('Hygraph webhook processed successfully', {
        eventId: event.id,
        entityType: event.entityType
      });
    } catch (error) {
      logger.error('Error handling Hygraph webhook', {
        error: error instanceof Error ? error.message : 'Unknown error',
        payload
      });
      throw error;
    }
  }

  /**
   * Handle Supabase webhook
   */
  async handleSupabaseWebhook(payload: SupabaseWebhookPayload): Promise<void> {
    try {
      logger.info('Processing Supabase webhook', {
        type: payload.type,
        table: payload.table,
        recordId: payload.record['id']
      });

      // Parse the webhook payload
      const event = this.parseSupabasePayload(payload);

      // Check for duplicate events
      if (this.isDuplicateEvent(event)) {
        logger.debug('Duplicate Supabase webhook event detected, skipping', {
          eventId: event.id
        });
        return;
      }

      // Mark event as processed
      this.markEventProcessed(event);

      // Route to appropriate handler based on entity type
      await this.routeEvent(event);

      logger.info('Supabase webhook processed successfully', {
        eventId: event.id,
        entityType: event.entityType
      });
    } catch (error) {
      logger.error('Error handling Supabase webhook', {
        error: error instanceof Error ? error.message : 'Unknown error',
        payload
      });
      throw error;
    }
  }

  /**
   * Parse Hygraph webhook payload into internal event format
   */
  private parseHygraphPayload(payload: HygraphWebhookPayload): WebhookEvent {
    const typename = payload.data.__typename;
    const entityType = this.mapTypenameToEntityType(typename);

    if (!entityType) {
      throw new AppError(
        `Unsupported Hygraph entity type: ${typename}`,
        400,
        'UNSUPPORTED_ENTITY_TYPE'
      );
    }

    return {
      id: `hygraph-${payload.operation}-${payload.data.id}-${Date.now()}`,
      source: 'hygraph',
      entityType,
      operation: payload.operation,
      entityId: payload.data.id,
      payload: payload.data,
      timestamp: new Date()
    };
  }

  /**
   * Parse Supabase webhook payload into internal event format
   */
  private parseSupabasePayload(payload: SupabaseWebhookPayload): WebhookEvent {
    const entityType = this.mapTableToEntityType(payload.table);

    if (!entityType) {
      throw new AppError(
        `Unsupported Supabase table: ${payload.table}`,
        400,
        'UNSUPPORTED_TABLE'
      );
    }

    return {
      id: `supabase-${payload.type}-${payload.record['id']}-${Date.now()}`,
      source: 'supabase',
      entityType,
      operation: payload.type.toLowerCase(),
      entityId: payload.record['id'],
      payload: payload.record,
      timestamp: new Date()
    };
  }

  /**
   * Map Hygraph typename to EntityType
   */
  private mapTypenameToEntityType(typename: string): EntityType | null {
    const mapping: Record<string, EntityType> = {
      'PracticeArea': EntityType.PRACTICE_AREA,
      'TeamMember': EntityType.TEAM_MEMBER,
      'Insight': EntityType.INSIGHT,
      'Resource': EntityType.RESOURCE,
      'JobPosting': EntityType.JOB_POSTING
    };

    return mapping[typename] || null;
  }

  /**
   * Map Supabase table name to EntityType
   */
  private mapTableToEntityType(table: string): EntityType | null {
    const mapping: Record<string, EntityType> = {
      'practice_areas': EntityType.PRACTICE_AREA,
      'team_members': EntityType.TEAM_MEMBER,
      'insights_analytics': EntityType.INSIGHT,
      'resource_downloads': EntityType.RESOURCE,
      'job_applications': EntityType.JOB_POSTING
    };

    return mapping[table] || null;
  }

  /**
   * Check if event is a duplicate
   */
  private isDuplicateEvent(event: WebhookEvent): boolean {
    // Create a unique key for the event
    const eventKey = `${event.source}-${event.entityType}-${event.entityId}-${event.operation}`;
    return this.processedEvents.has(eventKey);
  }

  /**
   * Mark event as processed
   */
  private markEventProcessed(event: WebhookEvent): void {
    const eventKey = `${event.source}-${event.entityType}-${event.entityId}-${event.operation}`;
    this.processedEvents.add(eventKey);
  }

  /**
   * Clean up old processed events
   */
  private cleanupProcessedEvents(): void {
    // In a production system, you'd want to track timestamps
    // For now, we'll just clear the set periodically
    if (this.processedEvents.size > 10000) {
      logger.info('Cleaning up processed events cache');
      this.processedEvents.clear();
    }
  }

  /**
   * Route event to appropriate sync handler
   */
  private async routeEvent(event: WebhookEvent): Promise<void> {
    try {
      // Queue the sync operation for async processing
      const jobData: SyncJobData = {
        entityType: event.entityType,
        entityId: event.entityId,
        operation: event.operation,
        source: event.source,
        payload: event.payload,
        priority: this.getJobPriority(event),
        timestamp: event.timestamp
      };
      await this.queueService.addSyncJob(jobData);

      logger.debug('Event queued for processing', {
        eventId: event.id,
        entityType: event.entityType,
        operation: event.operation
      });
    } catch (error) {
      logger.error('Error routing event', {
        error: error instanceof Error ? error.message : 'Unknown error',
        event
      });
      throw error;
    }
  }

  /**
   * Determine job priority based on event characteristics
   */
  private getJobPriority(event: WebhookEvent): number {
    // Higher priority for certain operations
    if (event.operation === 'delete') {
      return 1; // High priority
    }
    if (event.operation === 'create') {
      return 2; // Medium-high priority
    }
    return 3; // Normal priority
  }

  /**
   * Get webhook handler status
   */
  async getStatus(): Promise<{
    processedEvents: number;
    queueStatus: any;
  }> {
    const queueStatus = await this.queueService.getQueueStatus();

    return {
      processedEvents: this.processedEvents.size,
      queueStatus
    };
  }
}
