import { Router, Request, Response } from 'express';
import { getMetrics, getPrometheusMetrics } from '../middleware/metrics';

const router = Router();

/**
 * GET /metrics
 * Prometheus-compatible metrics endpoint
 */
router.get('/', (_req: Request, res: Response) => {
  res.set('Content-Type', 'text/plain; version=0.0.4');
  res.send(getPrometheusMetrics());
});

/**
 * GET /metrics/json
 * JSON format metrics for debugging
 */
router.get('/json', (_req: Request, res: Response) => {
  res.json(getMetrics());
});

export default router;
