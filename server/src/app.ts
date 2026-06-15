import express from 'express';
import path from 'path';
import cors from 'cors';
import helmet from 'helmet';
import mongoose from 'mongoose';
import { errorHandler } from './middleware/errorHandler';
import { authRoutes } from './routes/auth';
import { buildRoutes } from './routes/builds';
import { repositoryRoutes } from './routes/repositories';
import { webhookRoutes } from './routes/webhooks';
import { logRoutes } from './routes/logs';
import { testRoutes } from './routes/tests';
import { alertRoutes } from './routes/alerts';
import { alertRoutingRoutes } from './routes/alertRouting';
import { analyticsRoutes } from './routes/analytics';
import { dependencyRoutes } from './routes/dependencies';

export function createApp() {
  const app = express();

  app.use(helmet());
  app.use(cors());
  app.use(express.json({ limit: '10mb' }));

  app.get('/api/health', (_req, res) => {
    const dbState = mongoose.connection.readyState;
    const dbStatus = dbState === 1 ? 'connected' : dbState === 2 ? 'connecting' : 'disconnected';
    res.json({
      status: dbState === 1 ? 'ok' : 'degraded',
      timestamp: new Date().toISOString(),
      database: dbStatus,
    });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/builds', buildRoutes);
  app.use('/api/repositories', repositoryRoutes);
  app.use('/api/webhooks', webhookRoutes);
  app.use('/api/logs', logRoutes);
  app.use('/api/tests', testRoutes);
  app.use('/api/alerts', alertRoutes);
  app.use('/api/alert-routing', alertRoutingRoutes);
  app.use('/api/analytics', analyticsRoutes);
  app.use('/api/dependencies', dependencyRoutes);

  if (process.env.NODE_ENV === 'production') {
    const clientDist = path.join(__dirname, '../../client/dist');
    app.use(express.static(clientDist));
    app.get('*', (_req, res) => {
      res.sendFile('index.html', { root: clientDist });
    });
  }

  app.use(errorHandler);

  return app;
}
