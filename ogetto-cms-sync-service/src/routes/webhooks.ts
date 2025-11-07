import { Router, Request, Response, NextFunction } from 'express';
import { container } from '../container';
import { logger } from '../utils/logger';
import { verifyHygraphSignature, verifySupabaseSignature } from '../middleware/webhookAuth';
import { validateHygraphPayload, validateSupabasePayload } from '../middleware/validation';
import { requestLogger } from '../middleware/requestLogger';
import { HygraphWebhookPayload, SupabaseWebhookPayload } from '../types';

const router = Router();

/**
 * Hygraph webhook endpoint
 * Receives webhooks from Hygraph CMS for content changes
 */
router.post(
  '/hygraph',
  requestLogger,
  verifyHygraphSignature,
  validateHygraphPayload,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const payload: HygraphWebhookPayload = req.body;

      logger.info('Received Hygraph webhook', {
        operation: payload.operation,
        typename: payload.data.__typename,
        id: payload.data.id
      });

      // Get webhook handler from container
      const webhookHandler = container.getWebhookHandler();

      // Process webhook asynchronously
      webhookHandler.handleHygraphWebhook(payload).catch((error) => {
        logger.error('Error processing Hygraph webhook', {
          error: error.message,
          payload
        });
      });

      // Respond immediately to acknowledge receipt
      res.status(202).json({
        success: true,
        message: 'Webhook received and queued for processing'
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Supabase webhook endpoint
 * Receives webhooks from Supabase for database changes
 */
router.post(
  '/supabase',
  requestLogger,
  verifySupabaseSignature,
  validateSupabasePayload,
  async (req: Request, res: Response, next: NextFunction) => {
    try {
      const payload: SupabaseWebhookPayload = req.body;

      logger.info('Received Supabase webhook', {
        type: payload.type,
        table: payload.table,
        recordId: payload.record['id']
      });

      // Get webhook handler from container
      const webhookHandler = container.getWebhookHandler();

      // Process webhook asynchronously
      webhookHandler.handleSupabaseWebhook(payload).catch((error) => {
        logger.error('Error processing Supabase webhook', {
          error: error.message,
          payload
        });
      });

      // Respond immediately to acknowledge receipt
      res.status(202).json({
        success: true,
        message: 'Webhook received and queued for processing'
      });
    } catch (error) {
      next(error);
    }
  }
);

/**
 * Webhook status endpoint
 * Check webhook processing status
 */
router.get('/status', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const webhookHandler = container.getWebhookHandler();
    const status = await webhookHandler.getStatus();

    res.json({
      success: true,
      status
    });
  } catch (error) {
    next(error);
  }
});

export default router;
