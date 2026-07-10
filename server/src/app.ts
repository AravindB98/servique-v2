import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { pinoHttp } from 'pino-http';
import swaggerUi from 'swagger-ui-express';
import { env, isTest } from './config/env.js';
import { logger } from './lib/logger.js';
import { apiLimiter } from './middleware/rateLimit.js';
import { errorHandler, notFoundHandler } from './middleware/error.js';
import { openapiSpec } from './docs/openapi.js';
import authRoutes from './modules/auth/auth.routes.js';
import userRoutes from './modules/users/users.routes.js';
import catalogRoutes from './modules/catalog/catalog.routes.js';
import orderRoutes from './modules/orders/orders.routes.js';
import inventoryRoutes from './modules/inventory/inventory.routes.js';
import qualityRoutes from './modules/quality/quality.routes.js';
import statsRoutes from './modules/stats/stats.routes.js';

export function createApp() {
  const app = express();

  app.disable('x-powered-by');
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: env.CORS_ORIGIN.split(','), credentials: true }));
  app.use(express.json({ limit: '1mb' }));
  if (!isTest) app.use(pinoHttp({ logger }));
  app.use('/api', apiLimiter);

  const api = express.Router();
  api.get('/health', (_req, res) => res.json({ status: 'ok', version: '2.0.0', uptime: process.uptime() }));
  api.use('/auth', authRoutes);
  api.use('/users', userRoutes);
  api.use('/catalog', catalogRoutes);
  api.use('/orders', orderRoutes);
  api.use('/inventory', inventoryRoutes);
  api.use('/quality', qualityRoutes);
  api.use('/stats', statsRoutes);
  api.use('/docs', swaggerUi.serve, swaggerUi.setup(openapiSpec as never));

  app.use('/api/v1', api);
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
