import { Request, Response, NextFunction } from 'express';
import crypto from 'crypto';
import { config } from '../config';
import { logger } from '../utils/logger';
import { AppError } from '../utils/errors';

/**
 * Verify Hygraph webhook signature
 */
export function verifyHygraphSignature(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  try {
    const signature = req.headers['gcms-signature'] as string;
    const secret = config.hygraph.webhookSecret;

    if (!secret) {
      logger.warn('Hygraph webhook secret not configured, skipping verification');
      next();
      return;
    }

    if (!signature) {
      throw new AppError('Missing webhook signature', 401, 'MISSING_SIGNATURE');
    }

    // Hygraph uses HMAC SHA256
    const body = JSON.stringify(req.body);
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(body)
      .digest('hex');

    if (signature !== expectedSignature) {
      throw new AppError('Invalid webhook signature', 401, 'INVALID_SIGNATURE');
    }

    logger.debug('Hygraph webhook signature verified');
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Verify Supabase webhook signature
 */
export function verifySupabaseSignature(
  req: Request,
  _res: Response,
  next: NextFunction
): void {
  try {
    const signature = req.headers['x-supabase-signature'] as string;
    const secret = config.supabase.webhookSecret;

    if (!secret) {
      logger.warn('Supabase webhook secret not configured, skipping verification');
      next();
      return;
    }

    if (!signature) {
      throw new AppError('Missing webhook signature', 401, 'MISSING_SIGNATURE');
    }

    // Supabase uses HMAC SHA256
    const body = JSON.stringify(req.body);
    const expectedSignature = crypto
      .createHmac('sha256', secret)
      .update(body)
      .digest('hex');

    if (signature !== expectedSignature) {
      throw new AppError('Invalid webhook signature', 401, 'INVALID_SIGNATURE');
    }

    logger.debug('Supabase webhook signature verified');
    next();
  } catch (error) {
    next(error);
  }
}
