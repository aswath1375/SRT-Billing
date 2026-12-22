import express, { NextFunction, Request, Response } from 'express';
import cors from 'cors';
import helmet from 'helmet';
import path from 'path';
import fs from 'fs';
import { ZodError } from 'zod';
import { config } from './config';
import { pool } from './db';
import { AppError } from './errors';
import { authRouter, requireAuth } from './auth';
import { customersRouter } from './routes/customers';
import { billsRouter } from './routes/bills';
import { dashboardRouter, reportsRouter, vegetablesRouter } from './routes/misc';
import { exportRouter } from './routes/export';
import { adminRouter } from './routes/admin';
import { ah } from './routes/util';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet({ contentSecurityPolicy: false }));
  app.use(cors({ origin: config.corsOrigins }));
  app.use(express.json({ limit: '1mb' }));

  app.get('/api/health', ah(async (_req, res) => {
    await pool.query('SELECT 1');
    res.json({ ok: true });
  }));
  app.use('/api/auth', authRouter);
  app.use('/api/customers', requireAuth, customersRouter);
  app.use('/api/bills', requireAuth, billsRouter);
  app.use('/api/vegetables', requireAuth, vegetablesRouter);
  app.use('/api/dashboard', requireAuth, dashboardRouter);
  app.use('/api/reports', requireAuth, reportsRouter);
  app.use('/api/export', requireAuth, exportRouter);
  app.use('/api/admin', requireAuth, adminRouter);
  app.use('/api', (_req, _res, next) => next(new AppError(404, 'Not found')));

  // Serve the built React app (single-service deployment)
  const dist = path.resolve(process.cwd(), config.frontendDist);
  if (fs.existsSync(path.join(dist, 'index.html'))) {
    app.use(express.static(dist));
    app.get('*', (_req, res) => res.sendFile(path.join(dist, 'index.html')));
  }

  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    if (err instanceof ZodError) {
      const msg = err.issues.map((i) => `${i.path.join('.') || 'value'}: ${i.message}`).join('; ');
      res.status(400).json({ error: msg, details: err.issues });
      return;
    }
    if (err instanceof AppError) { res.status(err.status).json({ error: err.message }); return; }
    const e = err as { code?: string; constraint?: string; status?: number; type?: string };
    if (e.code === '23505') {
      const msg = e.constraint?.includes('bill_no') ? 'This bill number already exists' :
        e.constraint?.includes('customers') ? 'A customer with this name and village already exists' : 'Duplicate value';
      res.status(409).json({ error: msg }); return;
    }
    if (e.code === '23503') { res.status(409).json({ error: 'This record is in use' }); return; }
    if (e.code === '22P02' || e.code === '22003' || e.code === '22007' || e.code === '22008' || e.code === '23514') {
      res.status(400).json({ error: 'Invalid or too large value' }); return;
    }
    if (e.status === 400 || e.type === 'entity.parse.failed') {
      res.status(400).json({ error: 'Invalid request body' }); return;
    }
    console.error(err);
    res.status(500).json({ error: 'Something went wrong on the server' });
  });
  return app;
}
