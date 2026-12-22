import { Router } from 'express';
import { pool } from '../db';
import { ah } from './util';

export const adminRouter = Router();

export async function dumpAll() {
  const out: Record<string, unknown> = { exported_at: new Date().toISOString(), version: 1 };
  for (const t of ['customers', 'vegetables', 'bills', 'bill_items', 'ledger']) {
    out[t] = (await pool.query(`SELECT * FROM ${t} ORDER BY id`)).rows;
  }
  return out;
}

// Full JSON backup of every business table (admin password hashes are never exported)
adminRouter.get('/backup', ah(async (_req, res) => {
  const stamp = new Date().toISOString().slice(0, 10);
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Content-Disposition', `attachment; filename="srt-backup-${stamp}.json"`);
  res.send(JSON.stringify(await dumpAll(), null, 1));
}));
