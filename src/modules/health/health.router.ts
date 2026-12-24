import { Router } from 'express';
import { isDatabaseUp } from '../../db/database.ts';

export const healthRouter = Router();

healthRouter.get('/', async (_req, res) => {
  if (await isDatabaseUp()) {
    res.json({ status: 'ok', database: 'up' });
  } else {
    res.status(503).json({ status: 'error', database: 'down' });
  }
});
