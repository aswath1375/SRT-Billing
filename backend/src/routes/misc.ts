import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db';
import { AppError } from '../errors';
import { ah, dateQ, idParam } from './util';

const TODAY = `(now() AT TIME ZONE 'Asia/Kolkata')::date`;

export const vegetablesRouter = Router();
vegetablesRouter.get('/', ah(async (_req, res) => {
  res.json((await pool.query('SELECT id,name_ta,name_en FROM vegetables ORDER BY name_en, name_ta')).rows);
}));
vegetablesRouter.post('/', ah(async (req, res) => {
  const b = z.object({ name_ta: z.string().trim().min(1).max(60), name_en: z.string().trim().max(60).default('') }).parse(req.body);
  const r = await pool.query('INSERT INTO vegetables (name_ta,name_en) VALUES ($1,$2) RETURNING *', [b.name_ta, b.name_en]);
  res.status(201).json(r.rows[0]);
}));
vegetablesRouter.put('/:id', ah(async (req, res) => {
  const b = z.object({ name_ta: z.string().trim().min(1).max(60), name_en: z.string().trim().max(60).default('') }).parse(req.body);
  const r = await pool.query('UPDATE vegetables SET name_ta=$2,name_en=$3 WHERE id=$1 RETURNING *', [idParam(req), b.name_ta, b.name_en]);
  if (!r.rowCount) throw new AppError(404, 'Vegetable not found');
  res.json(r.rows[0]);
}));
vegetablesRouter.delete('/:id', ah(async (req, res) => {
  const veg = await pool.query('SELECT name_ta,name_en FROM vegetables WHERE id=$1', [idParam(req)]);
  if (!veg.rowCount) throw new AppError(404, 'Vegetable not found');
  const names = [veg.rows[0].name_ta, veg.rows[0].name_en].filter(Boolean);
  if (names.length) {
    const used = await pool.query(
      `SELECT 1 FROM bill_items WHERE vegetable_name = ANY($1::text[]) LIMIT 1`,
      [names],
    );
    if (used.rowCount) throw new AppError(409, 'This vegetable is used in saved bills and cannot be deleted');
  }
  await pool.query('DELETE FROM vegetables WHERE id=$1', [idParam(req)]);
  res.json({ ok: true });
}));

export const dashboardRouter = Router();
dashboardRouter.get('/', ah(async (_req, res) => {
  const [a, p, o, recent, totals, pending] = await Promise.all([
    pool.query(`SELECT COUNT(*)::int AS bills, COALESCE(SUM(bill_total),0)::text AS sales FROM bills WHERE bill_date = ${TODAY}`),
    pool.query(`SELECT COALESCE(-SUM(amount),0)::text AS payments FROM ledger WHERE entry_type='payment' AND entry_date = ${TODAY}`),
    pool.query(`SELECT COALESCE(SUM(outstanding) FILTER (WHERE outstanding > 0),0)::text AS outstanding,
                       COUNT(*) FILTER (WHERE outstanding > 0)::int AS debtors FROM customer_summary`),
    pool.query(`SELECT id,bill_no,bill_date,customer_name,village,bill_total,payment,total_balance FROM bills ORDER BY created_at DESC LIMIT 8`),
    pool.query(`SELECT
      (SELECT COUNT(*)::int FROM customers) AS customers,
      (SELECT COUNT(*)::int FROM vegetables) AS vegetables,
      (SELECT COUNT(*)::int FROM bills) AS bills,
      (SELECT COALESCE(SUM(bill_total),0)::text FROM bills) AS total_sales`),
    pool.query(`SELECT COUNT(*)::int AS bills FROM bills WHERE total_balance > 0`),
  ]);
  res.json({
    bills_today: a.rows[0].bills, sales_today: a.rows[0].sales, payments_today: p.rows[0].payments,
    total_outstanding: o.rows[0].outstanding, customers_with_balance: o.rows[0].debtors, recent_bills: recent.rows,
    total_sales: totals.rows[0].total_sales, total_customers: totals.rows[0].customers,
    total_vegetables: totals.rows[0].vegetables, total_bills: totals.rows[0].bills,
    pending_bills: pending.rows[0].bills,
  });
}));

export const reportsRouter = Router();
const rangeQ = z.object({ from: dateQ, to: dateQ, period: z.enum(['daily', 'monthly']).default('daily') });

export async function salesReport(period: 'daily' | 'monthly', from?: string, to?: string) {
  const key = period === 'daily' ? `to_char(%s,'YYYY-MM-DD')` : `to_char(%s,'YYYY-MM')`;
  const p: unknown[] = []; const bw: string[] = []; const lw: string[] = [`entry_type='payment'`];
  if (from) { p.push(from); bw.push(`bill_date >= $${p.length}`); lw.push(`entry_date >= $${p.length}`); }
  if (to) { p.push(to); bw.push(`bill_date <= $${p.length}`); lw.push(`entry_date <= $${p.length}`); }
  const sales = await pool.query(
    `SELECT ${key.replace('%s', 'bill_date')} AS period, COUNT(*)::int AS bills, COALESCE(SUM(total_bags),0)::text AS bags,
            COALESCE(SUM(bill_total),0)::text AS sales FROM bills ${bw.length ? 'WHERE ' + bw.join(' AND ') : ''} GROUP BY 1`, p);
  const pays = await pool.query(
    `SELECT ${key.replace('%s', 'entry_date')} AS period, COALESCE(-SUM(amount),0)::text AS payments
     FROM ledger WHERE ${lw.join(' AND ')} GROUP BY 1`, p);
  const map = new Map<string, { period: string; bills: number; bags: string; sales: string; payments: string }>();
  for (const s of sales.rows) map.set(s.period, { ...s, payments: '0' });
  for (const x of pays.rows) { const e = map.get(x.period) || { period: x.period, bills: 0, bags: '0', sales: '0', payments: '0' }; e.payments = x.payments; map.set(x.period, e); }
  return [...map.values()].sort((a, b) => b.period.localeCompare(a.period));
}

reportsRouter.get('/sales', ah(async (req, res) => {
  const q = rangeQ.parse(req.query);
  res.json(await salesReport(q.period, q.from, q.to));
}));
reportsRouter.get('/outstanding', ah(async (_req, res) => {
  res.json((await pool.query(`SELECT id,name,village,phone,total_purchases,total_payments,outstanding FROM customer_summary WHERE outstanding <> 0 ORDER BY outstanding DESC`)).rows);
}));
reportsRouter.get('/payments', ah(async (req, res) => {
  const q = rangeQ.parse(req.query);
  const p: unknown[] = []; const w = [`l.entry_type='payment'`];
  if (q.from) { p.push(q.from); w.push(`l.entry_date >= $${p.length}`); }
  if (q.to) { p.push(q.to); w.push(`l.entry_date <= $${p.length}`); }
  res.json((await pool.query(
    `SELECT l.id,l.entry_date,c.id AS customer_id,c.name AS customer_name,c.village,(-l.amount)::text AS amount,l.note,b.bill_no,l.bill_id
     FROM ledger l JOIN customers c ON c.id=l.customer_id LEFT JOIN bills b ON b.id=l.bill_id
     WHERE ${w.join(' AND ')} ORDER BY l.entry_date DESC, l.id DESC LIMIT 2000`, p)).rows);
}));
reportsRouter.delete('/payments/:id', ah(async (req, res) => {
  const r = await pool.query(`DELETE FROM ledger WHERE id=$1 AND entry_type='payment' AND bill_id IS NULL`, [idParam(req)]);
  if (!r.rowCount) throw new AppError(404, 'Standalone payment not found (payments saved with a bill are changed by editing the bill)');
  res.json({ ok: true });
}));
