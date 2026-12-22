import { NextFunction, Request, Response, Router } from 'express';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import rateLimit from 'express-rate-limit';
import { z } from 'zod';
import { config } from './config';
import { pool } from './db';
import { AppError } from './errors';

export interface AuthedRequest extends Request { admin?: { id: number; username: string } }

export function requireAuth(req: AuthedRequest, _res: Response, next: NextFunction) {
  const h = req.headers.authorization || '';
  const token = h.startsWith('Bearer ') ? h.slice(7) : '';
  try {
    const p = jwt.verify(token, config.jwtSecret) as { id: number; username: string };
    req.admin = { id: p.id, username: p.username };
    next();
  } catch {
    next(new AppError(401, 'Please log in'));
  }
}

export async function ensureAdmin() {
  const r = await pool.query('SELECT 1 FROM admins LIMIT 1');
  if (r.rowCount) return;
  if (!config.adminPassword) throw new Error('Set ADMIN_PASSWORD in the environment to create the first admin');
  if (config.adminPassword.length < 6) throw new Error('ADMIN_PASSWORD must be at least 6 characters');
  const hash = await bcrypt.hash(config.adminPassword, 12);
  await pool.query('INSERT INTO admins (username,password_hash) VALUES ($1,$2) ON CONFLICT (username) DO NOTHING', [config.adminUsername, hash]);
  console.log('Initial admin account is ready');
}

export const authRouter = Router();
const loginLimiter = rateLimit({ windowMs: 15 * 60 * 1000, limit: config.isProd ? 20 : 1000, standardHeaders: true, legacyHeaders: false,
  message: { error: 'Too many login attempts. Try again later.' } });

authRouter.post('/login', loginLimiter, async (req, res, next) => {
  try {
    const { username, password } = z.object({ username: z.string().trim().min(1), password: z.string().min(1) }).parse(req.body);
    const r = await pool.query('SELECT id,username,password_hash FROM admins WHERE username=$1', [username]);
    const a = r.rows[0];
    const ok = a && (await bcrypt.compare(password, a.password_hash));
    if (!ok) throw new AppError(401, 'Wrong username or password');
    const token = jwt.sign({ id: a.id, username: a.username }, config.jwtSecret, { expiresIn: '12h' });
    res.json({ token, username: a.username });
  } catch (e) { next(e); }
});

authRouter.get('/me', requireAuth, (req: AuthedRequest, res) => res.json(req.admin));

authRouter.post('/change-password', requireAuth, async (req: AuthedRequest, res, next) => {
  try {
    const { current, next: nw } = z.object({ current: z.string().min(1), next: z.string().min(8, 'New password must be at least 8 characters') }).parse(req.body);
    const r = await pool.query('SELECT password_hash FROM admins WHERE id=$1', [req.admin!.id]);
    if (!(await bcrypt.compare(current, r.rows[0].password_hash))) throw new AppError(400, 'Current password is wrong');
    await pool.query('UPDATE admins SET password_hash=$1 WHERE id=$2', [await bcrypt.hash(nw, 12), req.admin!.id]);
    res.json({ ok: true });
  } catch (e) { next(e); }
});
