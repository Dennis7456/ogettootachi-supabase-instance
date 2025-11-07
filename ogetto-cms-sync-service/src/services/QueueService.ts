import Bull, { Queue, Job, JobOptions } from 'bull';
import { logger } from '../utils/logger';
import { config } from '../config';
import { EntityType, SyncResult, SyncJobData } from '../types';
import { SyncService } from './SyncService';

/**
 * Queue service for managing async sync operations
 */
export class QueueService {
  private syncQueue: Queue<SyncJobData>;
  private deadLetterQueue: Queue<SyncJobData>;
  private syncService: SyncService | null = null;
  private isProcessing: boolean = false;

  constructor() {
    const redisConfig = this.parseRedisUrl(config.redis.url);
    const redisOptions: any = config.redis.password 
      ? { ...redisConfig, password: config.redis.password }
      : redisConfig;

    // Initialize main sync queue
    this.syncQueue = new Bull<SyncJobData>('sync-operations', {
      redis: redisOptions,
      defaultJobOptions: {
        attempts: config.sync.retryAttempts,
        backoff: {
          type: 'exponential',
          delay: config.sync.retryDelayMs
        },
        removeOnComplete: 100, // Keep last 100 completed jobs
        removeOnFail: false // Keep failed jobs for inspection
      }
    });

    // Initialize dead letter queue for failed operations
    this.deadLetterQueue = new Bull<SyncJobData>('sync-dead-letter', {
      redis: redisOptions
    });

    this.setupEventHandlers();
  }

  /**
   * Parse Redis URL into host and port
   */
  private parseRedisUrl(url: string): { host: string; port: number } {
    const match = url.match(/redis:\/\/([^:]+):(\d+)/);
    if (match && match[1] && match[2]) {
      return {
        host: match[1],
        port: parseInt(match[2], 10)
      };
    }
    // Default to localhost
    return { host: 'localhost', port: 6379 };
  }

  /**
   * Set sync service for job processing
   */
  setSyncService(syncService: SyncService): void {
    this.syncService = syncService;
  }

  /**
   * Setup event handlers for queue monitoring
   */
  private setupEventHandlers(): void {
    // Job completed successfully
    this.syncQueue.on('completed', (job: Job<SyncJobData>) => {
      logger.info('Sync job completed', {
        jobId: job.id,
        entityType: job.data.entityType,
        entityId: job.data.entityId,
        operation: job.data.operation,
        duration: Date.now() - job.timestamp
      });
    });

    // Job failed
    this.syncQueue.on('failed', (job: Job<SyncJobData>, err: Error) => {
      logger.error('Sync job failed', {
        jobId: job.id,
        entityType: job.data.entityType,
        entityId: job.data.entityId,
        operation: job.data.operation,
        error: err.message,
        attemptsMade: job.attemptsMade,
        attemptsTotal: job.opts.attempts
      });

      // Move to dead letter queue if all retries exhausted
      if (job.attemptsMade >= (job.opts.attempts || 3)) {
        this.moveToDeadLetterQueue(job).catch((error) => {
          logger.error('Failed to move job to dead letter queue', {
            jobId: job.id,
            error: error.message
          });
        });
      }
    });

    // Job is active
    this.syncQueue.on('active', (job: Job<SyncJobData>) => {
      logger.debug('Sync job started', {
        jobId: job.id,
        entityType: job.data.entityType,
        entityId: job.data.entityId,
        operation: job.data.operation
      });
    });

    // Job stalled
    this.syncQueue.on('stalled', (job: Job<SyncJobData>) => {
      logger.warn('Sync job stalled', {
        jobId: job.id,
        entityType: job.data.entityType,
        entityId: job.data.entityId
      });
    });

    // Queue error
    this.syncQueue.on('error', (error: Error) => {
      logger.error('Queue error', { error: error.message });
    });
  }

  /**
   * Start processing jobs
   */
  async startProcessing(): Promise<void> {
    if (this.isProcessing) {
      logger.warn('Queue processing already started');
      return;
    }

    if (!this.syncService) {
      throw new Error('SyncService not set. Call setSyncService() first.');
    }

    logger.info('Starting queue processing');

    // Process jobs with concurrency
    this.syncQueue.process(5, async (job: Job<SyncJobData>) => {
      return this.processJob(job);
    });

    this.isProcessing = true;
  }

  /**
   * Process a sync job
   */
  private async processJob(job: Job<SyncJobData>): Promise<SyncResult> {
    const { entityType, entityId, operation, source } = job.data;

    logger.info('Processing sync job', {
      jobId: job.id,
      entityType,
      entityId,
      operation,
      source
    });

    if (!this.syncService) {
      throw new Error('SyncService not initialized');
    }

    try {
      let result: SyncResult;

      // Route to appropriate sync method based on entity type
      switch (entityType) {
        case EntityType.PRACTICE_AREA:
          result = await this.syncService.syncPracticeArea(entityId);
          break;
        case EntityType.TEAM_MEMBER:
          result = await this.syncService.syncTeamMember(entityId);
          break;
        case EntityType.INSIGHT:
          result = await this.syncService.syncInsight(entityId);
          break;
        case EntityType.RESOURCE:
          result = await this.syncService.syncResource(entityId);
          break;
        case EntityType.JOB_POSTING:
          result = await this.syncService.syncJobPosting(entityId);
          break;
        default:
          throw new Error(`Unsupported entity type: ${entityType}`);
      }

      // Update job progress
      await job.progress(100);

      return result;
    } catch (error) {
      logger.error('Error processing sync job', {
        jobId: job.id,
        entityType,
        entityId,
        error: error instanceof Error ? error.message : 'Unknown error'
      });
      throw error;
    }
  }

  /**
   * Add a sync job to the queue
   */
  async addSyncJob(data: SyncJobData): Promise<Job<SyncJobData>> {
    const jobOptions: JobOptions = {
      priority: data.priority || 3,
      jobId: `${data.entityType}-${data.entityId}-${Date.now()}`,
      timeout: config.sync.syncTimeoutMs
    };

    const job = await this.syncQueue.add(data, jobOptions);

    logger.debug('Sync job added to queue', {
      jobId: job.id,
      entityType: data.entityType,
      entityId: data.entityId,
      priority: jobOptions.priority
    });

    return job;
  }

  /**
   * Move failed job to dead letter queue
   */
  private async moveToDeadLetterQueue(job: Job<SyncJobData>): Promise<void> {
    logger.warn('Moving job to dead letter queue', {
      jobId: job.id,
      entityType: job.data.entityType,
      entityId: job.data.entityId
    });

    await this.deadLetterQueue.add({
      ...job.data,
      retryCount: job.attemptsMade
    });
  }

  /**
   * Get queue status and statistics
   */
  async getQueueStatus(): Promise<{
    waiting: number;
    active: number;
    completed: number;
    failed: number;
    delayed: number;
    deadLetter: number;
  }> {
    const [waiting, active, completed, failed, delayed] = await Promise.all([
      this.syncQueue.getWaitingCount(),
      this.syncQueue.getActiveCount(),
      this.syncQueue.getCompletedCount(),
      this.syncQueue.getFailedCount(),
      this.syncQueue.getDelayedCount()
    ]);

    const deadLetter = await this.deadLetterQueue.getWaitingCount();

    return {
      waiting,
      active,
      completed,
      failed,
      delayed,
      deadLetter
    };
  }

  /**
   * Get failed jobs for manual inspection
   */
  async getFailedJobs(limit: number = 10): Promise<Job<SyncJobData>[]> {
    return this.syncQueue.getFailed(0, limit - 1);
  }

  /**
   * Get dead letter jobs
   */
  async getDeadLetterJobs(limit: number = 10): Promise<Job<SyncJobData>[]> {
    return this.deadLetterQueue.getJobs(['waiting', 'active'], 0, limit - 1);
  }

  /**
   * Retry a failed job
   */
  async retryJob(jobId: string): Promise<void> {
    const job = await this.syncQueue.getJob(jobId);
    if (!job) {
      throw new Error(`Job ${jobId} not found`);
    }

    await job.retry();
    logger.info('Job retry initiated', { jobId });
  }

  /**
   * Clear completed jobs
   */
  async clearCompleted(): Promise<void> {
    await this.syncQueue.clean(0, 'completed');
    logger.info('Completed jobs cleared');
  }

  /**
   * Pause queue processing
   */
  async pause(): Promise<void> {
    await this.syncQueue.pause();
    this.isProcessing = false;
    logger.info('Queue processing paused');
  }

  /**
   * Resume queue processing
   */
  async resume(): Promise<void> {
    await this.syncQueue.resume();
    this.isProcessing = true;
    logger.info('Queue processing resumed');
  }

  /**
   * Shutdown queue service
   */
  async shutdown(): Promise<void> {
    logger.info('Shutting down queue service');

    await this.syncQueue.close();
    await this.deadLetterQueue.close();

    this.isProcessing = false;
    logger.info('Queue service shut down');
  }
}
