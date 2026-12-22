import { Router } from 'express';
import { z } from 'zod';
import { pool, tx } from '../db';
import { billSchema, createBill, getBill, peekNextBillNo, updateBill } from '../services/billing';
import { ah, dateQ, idParam } from './util';

export const billsRouter = Router();

export const listFilter = z.object({
  q: z.string().trim().default(''),
  from: dateQ, to: dateQ,
  customer_id: z.coerce.number().int().positive().optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(500).default(25),
});

export function buildBillWhere(f: z.infer<typeof listFilter>) {
  const where: string[] = []; const p: unknown[] = [];
  if (f.q) {
    p.push(f.q);
    where.push(`(b.customer_name ILIKE '%'||$${p.length}||'%' OR b.village ILIKE '%'||$${p.length}||'%' OR b.bill_no::text = $${p.length})`);
  }
  if (f.from) { p.push(f.from); where.push(`b.bill_date >= $${p.length}`); }
  if (f.to) { p.push(f.to); where.push(`b.bill_date <= $${p.length}`); }
  if (f.customer_id) { p.push(f.customer_id); where.push(`b.customer_id = $${p.length}`); }
  return { sql: where.length ? 'WHERE ' + where.join(' AND ') : '', params: p };
}

billsRouter.get('/next-number', ah(async (_req, res) => { res.json({ bill_no: await peekNextBillNo(pool) }); }));

billsRouter.get('/', ah(async (req, res) => {
  const f = listFilter.parse(req.query);
  const w = buildBillWhere(f);
  const total = await pool.query(`SELECT COUNT(*)::int AS n, COALESCE(SUM(bill_total),0)::text AS sales FROM bills b ${w.sql}`, w.params);
  const rows = await pool.query(
    `SELECT b.id,b.bill_no,b.bill_date,b.customer_id,b.customer_name,b.village,b.previous_balance,b.bill_total,b.payment,b.total_balance,b.total_bags
     FROM bills b ${w.sql} ORDER BY b.bill_date DESC, b.bill_no DESC LIMIT ${f.limit} OFFSET ${(f.page - 1) * f.limit}`, w.params);
  res.json({ total: total.rows[0].n, sales: total.rows[0].sales, page: f.page, limit: f.limit, rows: rows.rows });
}));

billsRouter.get('/:id', ah(async (req, res) => { res.json(await getBill(pool, idParam(req))); }));

billsRouter.post('/', ah(async (req, res) => {
  const input = billSchema.parse(req.body);
  const id = await tx((c) => createBill(c, input));
  res.status(201).json(await getBill(pool, id));
}));

billsRouter.put('/:id', ah(async (req, res) => {
  const id = idParam(req);
  const input = billSchema.parse(req.body);
  await tx((c) => updateBill(c, id, input));
  res.json(await getBill(pool, id));
}));

billsRouter.delete('/:id', ah(async (req, res) => {
  const id = idParam(req);
  const r = await pool.query('DELETE FROM bills WHERE id=$1', [id]);   // items + ledger rows cascade
  if (!r.rowCount) { res.status(404).json({ error: 'Bill not found' }); return; }
  res.json({ ok: true });
}));
