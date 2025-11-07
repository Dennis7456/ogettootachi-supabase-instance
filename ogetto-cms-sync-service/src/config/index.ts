import dotenv from 'dotenv';
import { logger } from '../utils/logger';

dotenv.config();

export interface ServiceConfig {
  server: {
    port: number;
    nodeEnv: string;
  };
  hygraph: {
    endpoint: string;
    token: string;
    webhookSecret: string;
  };
  supabase: {
    url: string;
    anonKey: string;
    serviceRoleKey: string;
    webhookSecret: string;
  };
  redis: {
    url: string;
    password?: string;
  };
  database: {
    url: string;
  };
  logging: {
    level: string;
    file: string;
  };
  email: {
    smtpHost: string;
    smtpPort: number;
    smtpUser: string;
    smtpPass: string;
    alertEmail: string;
  };
  sync: {
    retryAttempts: number;
    retryDelayMs: number;
    maxRetryDelayMs: number;
    syncTimeoutMs: number;
    batchSize: number;
  };
}

class ConfigManager {
  private config: ServiceConfig | null = null;

  /**
   * Load and validate configuration
   */
  load(): ServiceConfig {
    if (this.config) {
      return this.config;
    }

    // Validate required environment variables
    const required = [
      'HYGRAPH_ENDPOINT',
      'HYGRAPH_TOKEN',
      'SUPABASE_URL',
      'SUPABASE_SERVICE_ROLE_KEY',
      'DATABASE_URL'
    ];

    const missing = required.filter(key => !process.env[key]);
    if (missing.length > 0) {
      throw new Error(`Missing required environment variables: ${missing.join(', ')}`);
    }

    const redisPassword = process.env['REDIS_PASSWORD'];
    
    this.config = {
      server: {
        port: parseInt(process.env['PORT'] || '3001', 10),
        nodeEnv: process.env['NODE_ENV'] || 'development'
      },
      hygraph: {
        endpoint: process.env['HYGRAPH_ENDPOINT']!,
        token: process.env['HYGRAPH_TOKEN']!,
        webhookSecret: process.env['HYGRAPH_WEBHOOK_SECRET'] || ''
      },
      supabase: {
        url: process.env['SUPABASE_URL']!,
        anonKey: process.env['SUPABASE_ANON_KEY'] || '',
        serviceRoleKey: process.env['SUPABASE_SERVICE_ROLE_KEY']!,
        webhookSecret: process.env['SUPABASE_WEBHOOK_SECRET'] || ''
      },
      redis: {
        url: process.env['REDIS_URL'] || 'redis://localhost:6379',
        ...(redisPassword && { password: redisPassword })
      },
      database: {
        url: process.env['DATABASE_URL']!
      },
      logging: {
        level: process.env['LOG_LEVEL'] || 'info',
        file: process.env['LOG_FILE'] || 'logs/sync-service.log'
      },
      email: {
        smtpHost: process.env['SMTP_HOST'] || 'smtp.gmail.com',
        smtpPort: parseInt(process.env['SMTP_PORT'] || '587', 10),
        smtpUser: process.env['SMTP_USER'] || '',
        smtpPass: process.env['SMTP_PASS'] || '',
        alertEmail: process.env['ALERT_EMAIL'] || ''
      },
      sync: {
        retryAttempts: parseInt(process.env['SYNC_RETRY_ATTEMPTS'] || '3', 10),
        retryDelayMs: parseInt(process.env['SYNC_RETRY_DELAY_MS'] || '1000', 10),
        maxRetryDelayMs: parseInt(process.env['SYNC_MAX_RETRY_DELAY_MS'] || '16000', 10),
        syncTimeoutMs: parseInt(process.env['SYNC_TIMEOUT_MS'] || '30000', 10),
        batchSize: parseInt(process.env['SYNC_BATCH_SIZE'] || '50', 10)
      }
    };

    logger.info('Configuration loaded successfully');
    return this.config;
  }

  /**
   * Get current configuration
   */
  get(): ServiceConfig {
    if (!this.config) {
      this.load();
    }
    return this.config!;
  }

  /**
   * Validate configuration
   */
  validate(): { valid: boolean; errors: string[] } {
    const errors: string[] = [];

    try {
      const config = this.get();

      // Validate URLs
      if (!config.hygraph.endpoint.startsWith('http')) {
        errors.push('Invalid Hygraph endpoint URL');
      }
      if (!config.supabase.url.startsWith('http')) {
        errors.push('Invalid Supabase URL');
      }
      if (!config.redis.url.startsWith('redis://')) {
        errors.push('Invalid Redis URL');
      }

      // Validate numeric values
      if (config.server.port < 1 || config.server.port > 65535) {
        errors.push('Invalid server port');
      }
      if (config.sync.retryAttempts < 0) {
        errors.push('Retry attempts must be non-negative');
      }
      if (config.sync.retryDelayMs < 0) {
        errors.push('Retry delay must be non-negative');
      }

    } catch (error) {
      errors.push(`Configuration validation error: ${error}`);
    }

    return {
      valid: errors.length === 0,
      errors
    };
  }
}

// Export singleton instance
export const configManager = new ConfigManager();
export const config = configManager.get();
