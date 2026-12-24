import express from 'express';
import { errorHandler, notFound } from './http/errors.ts';
import { healthRouter } from './modules/health/health.router.ts';

export function createApp() {
  const app = express();

  app.use(express.json());
  app.use('/health', healthRouter);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
