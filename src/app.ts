import cookieParser from 'cookie-parser';
import express from 'express';
import { errorHandler, notFound } from './http/errors.ts';
import { createAuthRouter } from './modules/auth/auth.router.ts';
import { healthRouter } from './modules/health/health.router.ts';
import { productsRouter } from './modules/inventory/products.router.ts';

export function createApp({ isProduction = false } = {}) {
  const app = express();

  app.use(express.json());
  app.use(cookieParser());
  app.use('/health', healthRouter);
  app.use('/auth', createAuthRouter({ secureCookies: isProduction }));
  app.use('/products', productsRouter);
  app.use(notFound);
  app.use(errorHandler);

  return app;
}
