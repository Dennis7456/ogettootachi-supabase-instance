import { createClient, SupabaseClient } from '@supabase/supabase-js';
import { Pool, PoolClient } from 'pg';
import { logger } from './logger';

// Database configuration interface
interface DatabaseConfig {
  supabaseUrl: string;
  supabaseServiceKey: string;
  postgresUrl?: string;
  maxConnections?: number;
  connectionTimeoutMs?: number;
}

// Singleton database connection manager
class DatabaseManager {
  private supabaseClient: SupabaseClient | null = null;
  private pgPool: Pool | null = null;
  private config: DatabaseConfig | null = null;

  /**
   * Initialize database connections
   */
  async initialize(config: DatabaseConfig): Promise<void> {
    this.config = config;

    // Initialize Supabase client
    this.supabaseClient = createClient(
      config.supabaseUrl,
      config.supabaseServiceKey,
      {
        auth: {
          autoRefreshToken: false,
          persistSession: false
        }
      }
    );

    // Initialize PostgreSQL connection pool if direct connection URL provided
    if (config.postgresUrl) {
      this.pgPool = new Pool({
        connectionString: config.postgresUrl,
        max: config.maxConnections || 20, // Increased pool size for better concurrency
        min: 2, // Minimum connections to keep alive
        connectionTimeoutMillis: config.connectionTimeoutMs || 5000,
        idleTimeoutMillis: 30000, // Close idle connections after 30s
        maxUses: 7500, // Recycle connections after 7500 uses
        allowExitOnIdle: false, // Keep pool alive
        ssl: process.env.NODE_ENV === 'production' ? { rejectUnauthorized: false } : false
      });

      // Pool event handlers for monitoring
      this.pgPool.on('connect', () => {
        logger.debug('New PostgreSQL client connected to pool');
      });

      this.pgPool.on('acquire', () => {
        logger.debug('PostgreSQL client acquired from pool');
      });

      this.pgPool.on('remove', () => {
        logger.debug('PostgreSQL client removed from pool');
      });

      this.pgPool.on('error', (err) => {
        logger.error('Unexpected PostgreSQL pool error:', err);
      });

      // Test connection
      try {
        const client = await this.pgPool.connect();
        await client.query('SELECT 1');
        client.release();
        logger.info('PostgreSQL connection pool initialized successfully');
      } catch (error) {
        logger.error('Failed to initialize PostgreSQL connection pool:', error);
        throw error;
      }
    }

    logger.info('Database connections initialized successfully');
  }

  /**
   * Get Supabase client instance
   */
  getSupabaseClient(): SupabaseClient {
    if (!this.supabaseClient) {
      throw new Error('Database not initialized. Call initialize() first.');
    }
    return this.supabaseClient;
  }

  /**
   * Get PostgreSQL pool instance
   */
  getPgPool(): Pool {
    if (!this.pgPool) {
      throw new Error('PostgreSQL pool not initialized. Provide postgresUrl in config.');
    }
    return this.pgPool;
  }

  /**
   * Execute a query with automatic connection management
   */
  async query<T = any>(text: string, params?: any[]): Promise<T[]> {
    if (this.pgPool) {
      const client = await this.pgPool.connect();
      try {
        const result = await client.query(text, params);
        return result.rows;
      } finally {
        client.release();
      }
    } else {
      // Fallback to Supabase client
      const { data, error } = await this.supabaseClient!.rpc('exec_sql', {
        sql: text,
        params: params || []
      });
      
      if (error) {
        throw error;
      }
      
      return data;
    }
  }

  /**
   * Execute a transaction
   */
  async transaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    if (!this.pgPool) {
      throw new Error('Transactions require direct PostgreSQL connection');
    }

    const client = await this.pgPool.connect();
    try {
      await client.query('BEGIN');
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  /**
   * Close all database connections
   */
  async close(): Promise<void> {
    if (this.pgPool) {
      await this.pgPool.end();
      this.pgPool = null;
    }
    
    this.supabaseClient = null;
    logger.info('Database connections closed');
  }

  /**
   * Execute a prepared statement (optimized for repeated queries)
   */
  async preparedQuery<T = any>(
    name: string,
    text: string,
    params?: any[]
  ): Promise<T[]> {
    if (!this.pgPool) {
      throw new Error('PostgreSQL pool not initialized');
    }

    const client = await this.pgPool.connect();
    try {
      const result = await client.query({
        name,
        text,
        values: params
      });
      return result.rows;
    } finally {
      client.release();
    }
  }

  /**
   * Batch query execution for improved performance
   */
  async batchQuery<T = any>(
    queries: Array<{ text: string; params?: any[] }>
  ): Promise<T[][]> {
    if (!this.pgPool) {
      throw new Error('PostgreSQL pool not initialized');
    }

    const client = await this.pgPool.connect();
    try {
      const results: T[][] = [];

      for (const query of queries) {
        const result = await client.query(query.text, query.params);
        results.push(result.rows);
      }

      return results;
    } finally {
      client.release();
    }
  }

  /**
   * Get pool statistics
   */
  getPoolStats(): {
    totalCount: number;
    idleCount: number;
    waitingCount: number;
  } | null {
    if (!this.pgPool) {
      return null;
    }

    return {
      totalCount: this.pgPool.totalCount,
      idleCount: this.pgPool.idleCount,
      waitingCount: this.pgPool.waitingCount
    };
  }

  /**
   * Health check for database connections
   */
  async healthCheck(): Promise<{ supabase: boolean; postgres: boolean }> {
    const health = { supabase: false, postgres: false };

    // Check Supabase connection
    try {
      if (this.supabaseClient) {
        const { error } = await this.supabaseClient.from('sync_metadata').select('count').limit(1);
        health.supabase = !error;
      }
    } catch (error) {
      logger.warn('Supabase health check failed:', error);
    }

    // Check PostgreSQL connection
    try {
      if (this.pgPool) {
        await this.query('SELECT 1');
        health.postgres = true;
      }
    } catch (error) {
      logger.warn('PostgreSQL health check failed:', error);
    }

    return health;
  }
}

// Export singleton instance
export const databaseManager = new DatabaseManager();

// Export types
export type { DatabaseConfig };
export { DatabaseManager };