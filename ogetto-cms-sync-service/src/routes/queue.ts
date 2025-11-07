import { Router, Request, Response, NextFunction } from 'express';
import { container } from '../container';
import { logger } from '../utils/logger';

const router = Router();

/**
 * Get queue status
 */
router.get('/status', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const queueService = container.getQueueService();
    const status = await queueService.getQueueStatus();

    res.json({
      success: true,
      status
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get failed jobs
 */
router.get('/failed', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = parseInt(req.query['limit'] as string) || 10;
    const queueService = container.getQueueService();
    const failedJobs = await queueService.getFailedJobs(limit);

    res.json({
      success: true,
      count: failedJobs.length,
      jobs: failedJobs.map(job => ({
        id: job.id,
        data: job.data,
        failedReason: job.failedReason,
        attemptsMade: job.attemptsMade,
        timestamp: job.timestamp
      }))
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Get dead letter jobs
 */
router.get('/dead-letter', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const limit = parseInt(req.query['limit'] as string) || 10;
    const queueService = container.getQueueService();
    const deadLetterJobs = await queueService.getDeadLetterJobs(limit);

    res.json({
      success: true,
      count: deadLetterJobs.length,
      jobs: deadLetterJobs.map(job => ({
        id: job.id,
        data: job.data,
        timestamp: job.timestamp
      }))
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Retry a failed job
 */
router.post('/retry/:jobId', async (req: Request, res: Response, next: NextFunction) => {
  try {
    const jobId = req.params['jobId'];
    if (!jobId) {
      throw new Error('Job ID is required');
    }
    const queueService = container.getQueueService();

    await queueService.retryJob(jobId);

    logger.info('Job retry requested', { jobId });

    res.json({
      success: true,
      message: `Job ${jobId} queued for retry`
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Pause queue processing
 */
router.post('/pause', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const queueService = container.getQueueService();
    await queueService.pause();

    res.json({
      success: true,
      message: 'Queue processing paused'
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Resume queue processing
 */
router.post('/resume', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const queueService = container.getQueueService();
    await queueService.resume();

    res.json({
      success: true,
      message: 'Queue processing resumed'
    });
  } catch (error) {
    next(error);
  }
});

/**
 * Clear completed jobs
 */
router.post('/clear-completed', async (_req: Request, res: Response, next: NextFunction) => {
  try {
    const queueService = container.getQueueService();
    await queueService.clearCompleted();

    res.json({
      success: true,
      message: 'Completed jobs cleared'
    });
  } catch (error) {
    next(error);
  }
});

export default router;
