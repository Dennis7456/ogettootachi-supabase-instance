import { SyncService, ISyncService } from '../services/SyncService';
import { HygraphClient, hygraphClient } from '../clients/HygraphClient';
import { SupabaseClient, supabaseClient } from '../clients/SupabaseClient';
import { QueueService } from '../services/QueueService';
import { WebhookHandler } from '../services/WebhookHandler';
import { ConflictResolutionService } from '../services/ConflictResolutionService';
import { databaseManager } from '../utils/database';
import { logger } from '../utils/logger';
import { config } from '../config';

/**
 * Service container for dependency injection
 */
class ServiceContainer {
  private services: Map<string, any> = new Map();
  private initialized: boolean = false;

  /**
   * Initialize all services
   */
  async initialize(): Promise<void> {
    if (this.initialized) {
      logger.warn('ServiceContainer already initialized');
      return;
    }

    try {
      logger.info('Initializing ServiceContainer...');

      // Initialize database connections
      await databaseManager.initialize({
        supabaseUrl: config.supabase.url,
        supabaseServiceKey: config.supabase.serviceRoleKey,
        postgresUrl: config.database.url,
        maxConnections: 10,
        connectionTimeoutMs: 5000
      });

      // Register API clients
      this.register('hygraphClient', hygraphClient);
      this.register('supabaseClient', supabaseClient);

      // Register core services
      const syncService = new SyncService();
      this.register('syncService', syncService);

      // Initialize sync service
      await syncService.initialize();

      // Register queue service
      const queueService = new QueueService();
      queueService.setSyncService(syncService);
      this.register('queueService', queueService);

      // Start queue processing
      await queueService.startProcessing();

      // Register webhook handler
      const webhookHandler = new WebhookHandler(syncService, queueService);
      this.register('webhookHandler', webhookHandler);

      // Register conflict resolution service
      const conflictResolutionService = new ConflictResolutionService(
        databaseManager.getPool(),
        logger
      );
      this.register('conflictResolutionService', conflictResolutionService);

      this.initialized = true;
      logger.info('ServiceContainer initialized successfully');
    } catch (error) {
      logger.error('Failed to initialize ServiceContainer:', error);
      throw error;
    }
  }

  /**
   * Register a service
   */
  register<T>(name: string, service: T): void {
    if (this.services.has(name)) {
      logger.warn(`Service ${name} already registered, overwriting`);
    }
    this.services.set(name, service);
    logger.debug(`Service registered: ${name}`);
  }

  /**
   * Get a service by name
   */
  get<T>(name: string): T {
    const service = this.services.get(name);
    if (!service) {
      throw new Error(`Service not found: ${name}`);
    }
    return service as T;
  }

  /**
   * Check if a service is registered
   */
  has(name: string): boolean {
    return this.services.has(name);
  }

  /**
   * Get all registered service names
   */
  getServiceNames(): string[] {
    return Array.from(this.services.keys());
  }

  /**
   * Get webhook handler
   */
  getWebhookHandler(): WebhookHandler {
    return this.get<WebhookHandler>('webhookHandler');
  }

  /**
   * Get queue service
   */
  getQueueService(): QueueService {
    return this.get<QueueService>('queueService');
  }

  /**
   * Get sync service
   */
  getSyncService(): ISyncService {
    return this.get<ISyncService>('syncService');
  }

  /**
   * Get conflict resolution service
   */
  getConflictResolutionService(): ConflictResolutionService {
    return this.get<ConflictResolutionService>('conflictResolutionService');
  }

  /**
   * Get Hygraph client
   */
  getHygraphClient(): HygraphClient {
    return this.get<HygraphClient>('hygraphClient');
  }

  /**
   * Get Supabase client
   */
  getSupabaseClient(): SupabaseClient {
    return this.get<SupabaseClient>('supabaseClient');
  }

  /**
   * Shutdown all services
   */
  async shutdown(): Promise<void> {
    logger.info('Shutting down ServiceContainer...');

    try {
      // Shutdown queue service
      if (this.has('queueService')) {
        const queueService = this.get<QueueService>('queueService');
        await queueService.shutdown();
      }

      // Close database connections
      await databaseManager.close();

      // Clear services
      this.services.clear();
      this.initialized = false;

      logger.info('ServiceContainer shutdown complete');
    } catch (error) {
      logger.error('Error during ServiceContainer shutdown:', error);
      throw error;
    }
  }

  /**
   * Health check for all services
   */
  async healthCheck(): Promise<{ healthy: boolean; services: Record<string, boolean> }> {
    const serviceHealth: Record<string, boolean> = {};

    // Check database health
    try {
      const dbHealth = await databaseManager.healthCheck();
      serviceHealth['database'] = dbHealth.supabase || dbHealth.postgres;
    } catch (error) {
      serviceHealth['database'] = false;
    }

    // Check Hygraph client
    try {
      const hygraph = this.get<HygraphClient>('hygraphClient');
      serviceHealth['hygraph'] = await hygraph.healthCheck();
    } catch (error) {
      serviceHealth['hygraph'] = false;
    }

    // Check Supabase client
    try {
      const supabase = this.get<SupabaseClient>('supabaseClient');
      serviceHealth['supabase'] = await supabase.healthCheck();
    } catch (error) {
      serviceHealth['supabase'] = false;
    }

    // Check if sync service is initialized
    try {
      const syncService = this.get<ISyncService>('syncService');
      serviceHealth['syncService'] = !!syncService;
    } catch (error) {
      serviceHealth['syncService'] = false;
    }

    // Check queue service
    try {
      const queueService = this.get<QueueService>('queueService');
      const queueStatus = await queueService.getQueueStatus();
      serviceHealth['queueService'] = queueStatus.active >= 0;
    } catch (error) {
      serviceHealth['queueService'] = false;
    }

    // Check webhook handler
    try {
      const webhookHandler = this.get<WebhookHandler>('webhookHandler');
      serviceHealth['webhookHandler'] = !!webhookHandler;
    } catch (error) {
      serviceHealth['webhookHandler'] = false;
    }

    const healthy = Object.values(serviceHealth).every(status => status);

    return {
      healthy,
      services: serviceHealth
    };
  }

  /**
   * Check if container is initialized
   */
  isInitialized(): boolean {
    return this.initialized;
  }
}

// Export singleton instance
export const container = new ServiceContainer();

// Export types
export { ServiceContainer };
