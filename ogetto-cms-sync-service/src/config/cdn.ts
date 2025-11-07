/**
 * CDN Configuration for Static Content Delivery
 * Provides configuration and utilities for CDN integration
 */

import { logger } from '../utils/logger';

export interface CDNConfig {
  enabled: boolean;
  provider: 'cloudflare' | 'cloudfront' | 'fastly' | 'custom';
  baseUrl: string;
  apiKey?: string;
  zoneId?: string;
  distributionId?: string;
  purgeEndpoint?: string;
}

export interface CacheControlOptions {
  maxAge?: number; // seconds
  sMaxAge?: number; // seconds (CDN cache)
  staleWhileRevalidate?: number; // seconds
  staleIfError?: number; // seconds
  public?: boolean;
  private?: boolean;
  noCache?: boolean;
  noStore?: boolean;
  mustRevalidate?: boolean;
}

/**
 * CDN Manager for cache control and purging
 */
export class CDNManager {
  private config: CDNConfig;

  constructor(config: CDNConfig) {
    this.config = config;
    logger.info('CDN Manager initialized', {
      enabled: config.enabled,
      provider: config.provider
    });
  }

  /**
   * Generate Cache-Control header value
   */
  generateCacheControl(options: CacheControlOptions): string {
    const directives: string[] = [];

    // Visibility
    if (options.public) {
      directives.push('public');
    } else if (options.private) {
      directives.push('private');
    }

    // Cache behavior
    if (options.noCache) {
      directives.push('no-cache');
    }
    if (options.noStore) {
      directives.push('no-store');
    }
    if (options.mustRevalidate) {
      directives.push('must-revalidate');
    }

    // Max age
    if (options.maxAge !== undefined) {
      directives.push(`max-age=${options.maxAge}`);
    }
    if (options.sMaxAge !== undefined) {
      directives.push(`s-maxage=${options.sMaxAge}`);
    }

    // Stale content handling
    if (options.staleWhileRevalidate !== undefined) {
      directives.push(`stale-while-revalidate=${options.staleWhileRevalidate}`);
    }
    if (options.staleIfError !== undefined) {
      directives.push(`stale-if-error=${options.staleIfError}`);
    }

    return directives.join(', ');
  }

  /**
   * Get CDN URL for a resource
   */
  getCDNUrl(path: string): string {
    if (!this.config.enabled) {
      return path;
    }

    // Remove leading slash if present
    const cleanPath = path.startsWith('/') ? path.slice(1) : path;

    return `${this.config.baseUrl}/${cleanPath}`;
  }

  /**
   * Purge CDN cache for specific URLs
   */
  async purgeCache(urls: string[]): Promise<{
    success: boolean;
    purgedCount: number;
    errors: string[];
  }> {
    if (!this.config.enabled) {
      logger.warn('CDN not enabled, skipping cache purge');
      return {
        success: true,
        purgedCount: 0,
        errors: []
      };
    }

    logger.info(`Purging CDN cache for ${urls.length} URLs`);

    try {
      switch (this.config.provider) {
        case 'cloudflare':
          return await this.purgeCloudflare(urls);
        case 'cloudfront':
          return await this.purgeCloudFront(urls);
        case 'fastly':
          return await this.purgeFastly(urls);
        case 'custom':
          return await this.purgeCustom(urls);
        default:
          throw new Error(`Unsupported CDN provider: ${this.config.provider}`);
      }
    } catch (error) {
      logger.error('Error purging CDN cache:', error);
      return {
        success: false,
        purgedCount: 0,
        errors: [error instanceof Error ? error.message : 'Unknown error']
      };
    }
  }

  /**
   * Purge Cloudflare cache
   */
  private async purgeCloudflare(urls: string[]): Promise<{
    success: boolean;
    purgedCount: number;
    errors: string[];
  }> {
    if (!this.config.apiKey || !this.config.zoneId) {
      throw new Error('Cloudflare API key and zone ID required');
    }

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${this.config.zoneId}/purge_cache`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ files: urls })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(`Cloudflare purge failed: ${JSON.stringify(result.errors)}`);
    }

    logger.info('Cloudflare cache purged successfully', { count: urls.length });

    return {
      success: true,
      purgedCount: urls.length,
      errors: []
    };
  }

  /**
   * Purge CloudFront cache
   */
  private async purgeCloudFront(urls: string[]): Promise<{
    success: boolean;
    purgedCount: number;
    errors: string[];
  }> {
    // CloudFront invalidation requires AWS SDK
    // This is a placeholder for the implementation
    logger.warn('CloudFront purge not implemented - requires AWS SDK');

    return {
      success: false,
      purgedCount: 0,
      errors: ['CloudFront purge not implemented']
    };
  }

  /**
   * Purge Fastly cache
   */
  private async purgeFastly(urls: string[]): Promise<{
    success: boolean;
    purgedCount: number;
    errors: string[];
  }> {
    if (!this.config.apiKey) {
      throw new Error('Fastly API key required');
    }

    const errors: string[] = [];
    let purgedCount = 0;

    // Fastly requires individual purge requests
    for (const url of urls) {
      try {
        const response = await fetch(url, {
          method: 'PURGE',
          headers: {
            'Fastly-Key': this.config.apiKey
          }
        });

        if (response.ok) {
          purgedCount++;
        } else {
          errors.push(`Failed to purge ${url}: ${response.statusText}`);
        }
      } catch (error) {
        errors.push(`Error purging ${url}: ${error}`);
      }
    }

    logger.info('Fastly cache purge complete', { purgedCount, errors: errors.length });

    return {
      success: errors.length === 0,
      purgedCount,
      errors
    };
  }

  /**
   * Purge custom CDN cache
   */
  private async purgeCustom(urls: string[]): Promise<{
    success: boolean;
    purgedCount: number;
    errors: string[];
  }> {
    if (!this.config.purgeEndpoint) {
      throw new Error('Custom CDN purge endpoint required');
    }

    const response = await fetch(this.config.purgeEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(this.config.apiKey && { 'Authorization': `Bearer ${this.config.apiKey}` })
      },
      body: JSON.stringify({ urls })
    });

    if (!response.ok) {
      throw new Error(`Custom CDN purge failed: ${response.statusText}`);
    }

    logger.info('Custom CDN cache purged successfully', { count: urls.length });

    return {
      success: true,
      purgedCount: urls.length,
      errors: []
    };
  }

  /**
   * Purge all CDN cache
   */
  async purgeAll(): Promise<{ success: boolean; error?: string }> {
    if (!this.config.enabled) {
      logger.warn('CDN not enabled, skipping cache purge');
      return { success: true };
    }

    logger.info('Purging all CDN cache');

    try {
      switch (this.config.provider) {
        case 'cloudflare':
          return await this.purgeAllCloudflare();
        default:
          throw new Error(`Purge all not supported for provider: ${this.config.provider}`);
      }
    } catch (error) {
      logger.error('Error purging all CDN cache:', error);
      return {
        success: false,
        error: error instanceof Error ? error.message : 'Unknown error'
      };
    }
  }

  /**
   * Purge all Cloudflare cache
   */
  private async purgeAllCloudflare(): Promise<{ success: boolean; error?: string }> {
    if (!this.config.apiKey || !this.config.zoneId) {
      throw new Error('Cloudflare API key and zone ID required');
    }

    const response = await fetch(
      `https://api.cloudflare.com/client/v4/zones/${this.config.zoneId}/purge_cache`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${this.config.apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ purge_everything: true })
      }
    );

    const result = await response.json();

    if (!response.ok || !result.success) {
      throw new Error(`Cloudflare purge all failed: ${JSON.stringify(result.errors)}`);
    }

    logger.info('All Cloudflare cache purged successfully');

    return { success: true };
  }

  /**
   * Check if CDN is enabled
   */
  isEnabled(): boolean {
    return this.config.enabled;
  }

  /**
   * Get CDN configuration
   */
  getConfig(): CDNConfig {
    return { ...this.config };
  }
}

/**
 * Default CDN configurations for common content types
 */
export const CDN_CACHE_PROFILES = {
  // Static assets (images, fonts, etc.) - cache for 1 year
  static: {
    maxAge: 31536000,
    sMaxAge: 31536000,
    public: true,
    staleWhileRevalidate: 86400
  },

  // API responses - cache for 5 minutes
  api: {
    maxAge: 300,
    sMaxAge: 300,
    public: true,
    staleWhileRevalidate: 60
  },

  // Dynamic content - cache for 1 minute
  dynamic: {
    maxAge: 60,
    sMaxAge: 60,
    public: true,
    staleWhileRevalidate: 30
  },

  // Private content - no CDN caching
  private: {
    maxAge: 0,
    private: true,
    noCache: true
  },

  // No caching at all
  noCache: {
    noStore: true,
    noCache: true
  }
} as const;

/**
 * Load CDN configuration from environment
 */
export function loadCDNConfig(): CDNConfig {
  return {
    enabled: process.env['CDN_ENABLED'] === 'true',
    provider: (process.env['CDN_PROVIDER'] as CDNConfig['provider']) || 'cloudflare',
    baseUrl: process.env['CDN_BASE_URL'] || '',
    apiKey: process.env['CDN_API_KEY'],
    zoneId: process.env['CDN_ZONE_ID'],
    distributionId: process.env['CDN_DISTRIBUTION_ID'],
    purgeEndpoint: process.env['CDN_PURGE_ENDPOINT']
  };
}

// Export singleton instance
export const cdnManager = new CDNManager(loadCDNConfig());
