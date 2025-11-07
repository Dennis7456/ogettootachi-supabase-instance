import { logger } from '../utils/logger';
import { HygraphClient } from '../clients/HygraphClient';
import { SupabaseClient } from '../clients/SupabaseClient';
import { RedisClient } from '../clients/RedisClient';

export interface HealthStatus {
  healthy: boolean;
  services: {
    hygraph: ServiceHealth;
    supabase: ServiceHealth;
    redis: ServiceHealth;
    database: ServiceHealth;
  };
  timestamp: string;
  uptime: number;
}

export interface ServiceHealth {
  status: 'healthy' | 'unhealthy' | 'degraded';
  responseTime?: number;
  error?: string;
  lastCheck?: string;
}

export class HealthCheckService {
  private startTime: number;
  private lastHealthCheck: HealthStatus | null = null;
  private checkInterval: NodeJS.Timeout | null = null;

  constructor(
    private hygraphClient: HygraphClient,
    private supabaseClient: SupabaseClient,
    private redisClient: RedisClient
  ) {
    this.startTime = Date.now();
  }

  /**
   * Start periodic health checks
   */
  startPeriodicChecks(intervalMs: number = 30000): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
    }

    this.checkInterval = setInterval(async () => {
      try {
        await this.checkHealth();
      } catch (error) {
        logger.error('Periodic health check failed', { error });
      }
    }, intervalMs);

    logger.info('Started periodic health checks', { intervalMs });
  }

  /**
   * Stop periodic health checks
   */
  stopPeriodicChecks(): void {
    if (this.checkInterval) {
      clearInterval(this.checkInterval);
      this.checkInterval = null;
      logger.info('Stopped periodic health checks');
    }
  }

  /**
   * Perform comprehensive health check
   */
  async checkHealth(): Promise<HealthStatus> {
    const checks = await Promise.allSettled([
      this.checkHygraph(),
      this.checkSupabase(),
      this.checkRedis(),
      this.checkDatabase(),
    ]);

    const [hygraphResult, supabaseResult, redisResult, databaseResult] = checks;

    const hygraph = hygraphResult.status === 'fulfilled' 
      ? hygraphResult.value 
      : { status: 'unhealthy' as const, error: String(hygraphResult.reason) };

    const supabase = supabaseResult.status === 'fulfilled'
      ? supabaseResult.value
      : { status: 'unhealthy' as const, error: String(supabaseResult.reason) };

    const redis = redisResult.status === 'fulfilled'
      ? redisResult.value
      : { status: 'unhealthy' as const, error: String(redisResult.reason) };

    const database = databaseResult.status === 'fulfilled'
      ? databaseResult.value
      : { status: 'unhealthy' as const, error: String(databaseResult.reason) };

    const healthy = 
      hygraph.status === 'healthy' &&
      supabase.status === 'healthy' &&
      redis.status === 'healthy' &&
      database.status === 'healthy';

    const healthStatus: HealthStatus = {
      healthy,
      services: {
        hygraph,
        supabase,
        redis,
        database,
      },
      timestamp: new Date().toISOString(),
      uptime: Date.now() - this.startTime,
    };

    this.lastHealthCheck = healthStatus;

    if (!healthy) {
      logger.warn('Health check failed', { healthStatus });
    }

    return healthStatus;
  }

  /**
   * Check Hygraph API health
   */
  private async checkHygraph(): Promise<ServiceHealth> {
    const startTime = Date.now();
    
    try {
      // Simple query to check connectivity
      await this.hygraphClient.query(`
        query HealthCheck {
          __typename
        }
      `);

      const responseTime = Date.now() - startTime;

      return {
        status: responseTime < 2000 ? 'healthy' : 'degraded',
        responseTime,
        lastCheck: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('Hygraph health check failed', { error });
      return {
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown error',
        lastCheck: new Date().toISOString(),
      };
    }
  }

  /**
   * Check Supabase health
   */
  private async checkSupabase(): Promise<ServiceHealth> {
    const startTime = Date.now();

    try {
      // Simple query to check connectivity
      const { error } = await this.supabaseClient
        .from('sync_metadata')
        .select('id')
        .limit(1);

      if (error) {
        throw error;
      }

      const responseTime = Date.now() - startTime;

      return {
        status: responseTime < 1000 ? 'healthy' : 'degraded',
        responseTime,
        lastCheck: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('Supabase health check failed', { error });
      return {
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown error',
        lastCheck: new Date().toISOString(),
      };
    }
  }

  /**
   * Check Redis health
   */
  private async checkRedis(): Promise<ServiceHealth> {
    const startTime = Date.now();

    try {
      await this.redisClient.ping();
      const responseTime = Date.now() - startTime;

      return {
        status: responseTime < 500 ? 'healthy' : 'degraded',
        responseTime,
        lastCheck: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('Redis health check failed', { error });
      return {
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown error',
        lastCheck: new Date().toISOString(),
      };
    }
  }

  /**
   * Check database health
   */
  private async checkDatabase(): Promise<ServiceHealth> {
    const startTime = Date.now();

    try {
      // Use Supabase client for database check
      const { error } = await this.supabaseClient.rpc('pg_backend_pid');

      if (error) {
        throw error;
      }

      const responseTime = Date.now() - startTime;

      return {
        status: responseTime < 1000 ? 'healthy' : 'degraded',
        responseTime,
        lastCheck: new Date().toISOString(),
      };
    } catch (error) {
      logger.error('Database health check failed', { error });
      return {
        status: 'unhealthy',
        error: error instanceof Error ? error.message : 'Unknown error',
        lastCheck: new Date().toISOString(),
      };
    }
  }

  /**
   * Get last health check result
   */
  getLastHealthCheck(): HealthStatus | null {
    return this.lastHealthCheck;
  }

  /**
   * Get service uptime in seconds
   */
  getUptime(): number {
    return Math.floor((Date.now() - this.startTime) / 1000);
  }
}
