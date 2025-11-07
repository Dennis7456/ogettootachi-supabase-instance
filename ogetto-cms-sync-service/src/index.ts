import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import dotenv from 'dotenv';
import { logger } from './utils/logger';
import { errorHandler } from './middleware/errorHandler';
import { container } from './container';
import { config } from './config';
import webhookRoutes from './routes/webhooks';
import queueRoutes from './routes/queue';
import { createConflictsRouter } from './routes/conflicts';
import { createGraphQLRouter } from './routes/graphql';
import { createAPIRouter } from './routes/api';

// Load environment variables
dotenv.config();

const app = express();
const PORT = config.server.port;

// Security middleware
app.use(helmet());
app.use(cors());

// Rate limiting
const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP, please try again later.'
});
app.use(limiter);

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/health', async (_req, res) => {
  try {
    const health = await container.healthCheck();
    res.status(health.healthy ? 200 : 503).json({
      status: health.healthy ? 'healthy' : 'unhealthy',
      timestamp: new Date().toISOString(),
      service: 'ogetto-cms-sync-service',
      services: health.services
    });
  } catch (error) {
    res.status(503).json({
      status: 'unhealthy',
      timestamp: new Date().toISOString(),
      service: 'ogetto-cms-sync-service',
      error: error instanceof Error ? error.message : 'Unknown error'
    });
  }
});

// API routes
app.get('/', (_req, res) => {
  res.json({
    message: 'Ogetto CMS Sync Service',
    version: '1.0.0',
    status: 'running',
    initialized: container.isInitialized()
  });
});

// Webhook routes
app.use('/webhooks', webhookRoutes);

// Queue management routes
app.use('/queue', queueRoutes);

// Conflict resolution routes (initialized after container)
let conflictsRouter: express.Router;
let graphqlRouter: express.Router;
let apiRouter: express.Router;

// Error handling middleware
app.use(errorHandler);

// Initialize services and start server
async function start() {
  try {
    logger.info('Starting Ogetto CMS Sync Service...');

    // Initialize service container
    await container.initialize();

    // Initialize conflict resolution routes after container is ready
    const conflictResolutionService = container.getConflictResolutionService();
    conflictsRouter = createConflictsRouter(conflictResolutionService);
    app.use('/conflicts', conflictsRouter);

    // Initialize GraphQL API Gateway
    const hygraphClient = container.getHygraphClient();
    const supabaseClient = container.getSupabaseClient();
    graphqlRouter = createGraphQLRouter(hygraphClient, supabaseClient);
    app.use('/graphql', graphqlRouter);

    // Initialize REST API routes
    apiRouter = createAPIRouter(hygraphClient, supabaseClient);
    app.use('/api', apiRouter);

    // Start server
    app.listen(PORT, () => {
      logger.info(`Sync service running on port ${PORT}`);
      logger.info(`Environment: ${config.server.nodeEnv}`);
    });
  } catch (error) {
    logger.error('Failed to start service:', error);
    process.exit(1);
  }
}

// Graceful shutdown
process.on('SIGTERM', async () => {
  logger.info('SIGTERM received, shutting down gracefully...');
  await container.shutdown();
  process.exit(0);
});

process.on('SIGINT', async () => {
  logger.info('SIGINT received, shutting down gracefully...');
  await container.shutdown();
  process.exit(0);
});

// Start the service
start();

export default app;