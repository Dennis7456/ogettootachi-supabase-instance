import { logger } from './logger';

/**
 * Base application error class
 */
export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly isOperational: boolean;
  public readonly context: Record<string, any> | undefined;
  public readonly details?: any;

  constructor(
    message: string,
    statusCode: number = 500,
    code?: string,
    isOperational: boolean = true,
    context?: Record<string, any>
  ) {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code || this.constructor.name.toUpperCase();
    this.isOperational = isOperational;
    this.context = context;

    Error.captureStackTrace(this, this.constructor);
  }
}

/**
 * Sync-specific errors
 */
export class SyncError extends AppError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 500, 'SYNC_ERROR', true, context);
  }
}

export class ConflictError extends AppError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 409, 'CONFLICT_ERROR', true, context);
  }
}

export class ConflictResolutionError extends AppError {
  constructor(message: string, details?: any, context?: Record<string, any>) {
    super(message, 500, 'CONFLICT_RESOLUTION_ERROR', true, context);
    this.details = details;
  }
}

export class ValidationError extends AppError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 400, 'VALIDATION_ERROR', true, context);
  }
}

export class NotFoundError extends AppError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 404, 'NOT_FOUND', true, context);
  }
}

export class AuthenticationError extends AppError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 401, 'AUTHENTICATION_ERROR', true, context);
  }
}

export class RateLimitError extends AppError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 429, 'RATE_LIMIT_ERROR', true, context);
  }
}

export class NetworkError extends AppError {
  constructor(message: string, context?: Record<string, any>) {
    super(message, 503, 'NETWORK_ERROR', true, context);
  }
}

/**
 * Error handler utility
 */
export class ErrorHandler {
  /**
   * Handle error with logging and optional retry
   */
  static async handle(
    error: Error,
    context?: Record<string, any>
  ): Promise<void> {
    if (error instanceof AppError) {
      logger.error(`${error.name}: ${error.message}`, {
        statusCode: error.statusCode,
        isOperational: error.isOperational,
        context: error.context,
        stack: error.stack,
        ...context
      });
    } else {
      logger.error(`Unexpected error: ${error.message}`, {
        stack: error.stack,
        ...context
      });
    }
  }

  /**
   * Determine if error is operational (expected) or programming error
   */
  static isOperational(error: Error): boolean {
    if (error instanceof AppError) {
      return error.isOperational;
    }
    return false;
  }

  /**
   * Wrap async function with error handling
   */
  static wrapAsync<T extends any[], R>(
    fn: (...args: T) => Promise<R>,
    context?: Record<string, any>
  ): (...args: T) => Promise<R> {
    return async (...args: T): Promise<R> => {
      try {
        return await fn(...args);
      } catch (error) {
        await ErrorHandler.handle(error as Error, context);
        throw error;
      }
    };
  }

  /**
   * Create error from unknown type
   */
  static fromUnknown(error: unknown, defaultMessage: string = 'Unknown error'): AppError {
    if (error instanceof AppError) {
      return error;
    }

    if (error instanceof Error) {
      return new AppError(error.message, 500, 'UNKNOWN_ERROR', false, undefined);
    }

    if (typeof error === 'string') {
      return new AppError(error, 500, 'UNKNOWN_ERROR', false, undefined);
    }

    return new AppError(defaultMessage, 500, 'UNKNOWN_ERROR', false, undefined);
  }
}

/**
 * Retry utility with exponential backoff
 */
export class RetryHandler {
  /**
   * Retry a function with exponential backoff
   */
  static async retry<T>(
    fn: () => Promise<T>,
    options: {
      maxAttempts?: number;
      initialDelayMs?: number;
      maxDelayMs?: number;
      shouldRetry?: (error: Error) => boolean;
      onRetry?: (attempt: number, error: Error) => void;
    } = {}
  ): Promise<T> {
    const {
      maxAttempts = 3,
      initialDelayMs = 1000,
      maxDelayMs = 16000,
      shouldRetry = () => true,
      onRetry
    } = options;

    let lastError: Error;

    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error as Error;

        // Check if we should retry
        if (attempt === maxAttempts || !shouldRetry(lastError)) {
          throw lastError;
        }

        // Calculate delay with exponential backoff
        const delay = Math.min(
          initialDelayMs * Math.pow(2, attempt - 1),
          maxDelayMs
        );

        logger.warn(`Retry attempt ${attempt}/${maxAttempts} after ${delay}ms`, {
          error: lastError.message
        });

        if (onRetry) {
          onRetry(attempt, lastError);
        }

        // Wait before retrying
        await new Promise(resolve => setTimeout(resolve, delay));
      }
    }

    throw lastError!;
  }

  /**
   * Check if error is retryable
   */
  static isRetryable(error: Error): boolean {
    // Network errors are retryable
    if (error instanceof NetworkError) {
      return true;
    }

    // Rate limit errors are retryable
    if (error instanceof RateLimitError) {
      return true;
    }

    // Timeout errors are retryable
    if (error.message.includes('timeout') || error.message.includes('ETIMEDOUT')) {
      return true;
    }

    // Connection errors are retryable
    if (error.message.includes('ECONNREFUSED') || error.message.includes('ENOTFOUND')) {
      return true;
    }

    // Authentication and validation errors are not retryable
    if (error instanceof AuthenticationError || error instanceof ValidationError) {
      return false;
    }

    return false;
  }
}

/**
 * Circuit breaker for preventing cascading failures
 */
export class CircuitBreaker {
  private failureCount: number = 0;
  private lastFailureTime: number = 0;
  private state: 'closed' | 'open' | 'half-open' = 'closed';

  constructor(
    private readonly threshold: number = 5,
    private readonly timeout: number = 60000 // 1 minute
  ) {}

  /**
   * Execute function with circuit breaker
   */
  async execute<T>(fn: () => Promise<T>): Promise<T> {
    if (this.state === 'open') {
      const timeSinceLastFailure = Date.now() - this.lastFailureTime;
      if (timeSinceLastFailure < this.timeout) {
        throw new AppError('Circuit breaker is open', 503, 'CIRCUIT_BREAKER_OPEN');
      }
      this.state = 'half-open';
    }

    try {
      const result = await fn();
      this.onSuccess();
      return result;
    } catch (error) {
      this.onFailure();
      throw error;
    }
  }

  private onSuccess(): void {
    this.failureCount = 0;
    this.state = 'closed';
  }

  private onFailure(): void {
    this.failureCount++;
    this.lastFailureTime = Date.now();

    if (this.failureCount >= this.threshold) {
      this.state = 'open';
      logger.error('Circuit breaker opened', {
        failureCount: this.failureCount,
        threshold: this.threshold
      });
    }
  }

  getState(): 'closed' | 'open' | 'half-open' {
    return this.state;
  }

  reset(): void {
    this.failureCount = 0;
    this.lastFailureTime = 0;
    this.state = 'closed';
  }
}
