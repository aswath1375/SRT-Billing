import { Router } from 'express';
import { z } from 'zod';
import { pool, tx } from '../db';
import { AppError } from '../errors';
import { fmt, parsePaise } from '../money';
import { ah, dateQ, idParam } from './util';

export const customersRouter = Router();

const customerSchema = z.object({
  name: z.string().trim().min(1, 'Customer name is required').max(120),
  village: z.string().trim().max(120).default(''),
  phone: z.string().trim().max(20).regex(/^[0-9+\-\s]*$/, 'Phone may contain digits only').default(''),
  opening_balance: z.union([z.string(), z.number()]).optional(),
});

customersRouter.get('/', ah(async (req, res) => {
  const q = String(req.query.q || '').trim();
  const r = await pool.query(
    `SELECT * FROM customer_summary
     WHERE ($1 = '' OR name ILIKE '%'||$1||'%' OR village ILIKE '%'||$1||'%' OR phone ILIKE '%'||$1||'%')
     ORDER BY name LIMIT 500`, [q]);
  res.json(r.rows);
}));

customersRouter.post('/', ah(async (req, res) => {
  const b = customerSchema.parse(req.body);
  const opening = parsePaise(b.opening_balance ?? 0, 'Opening balance', true);
  const id = await tx(async (c) => {
    const r = await c.query('INSERT INTO customers (name,village,phone) VALUES ($1,$2,$3) RETURNING id', [b.name, b.village, b.phone]);
    if (opening !== 0n) {
      await c.query(`INSERT INTO ledger (customer_id,entry_type,entry_date,amount,note)
                     VALUES ($1,'opening',(now() AT TIME ZONE 'Asia/Kolkata')::date,$2,'Opening balance')`, [r.rows[0].id, fmt(opening)]);
    }
    return r.rows[0].id as number;
  });
  res.status(201).json((await pool.query('SELECT * FROM customer_summary WHERE id=$1', [id])).rows[0]);
}));

customersRouter.get('/:id', ah(async (req, res) => {
  const r = await pool.query('SELECT * FROM customer_summary WHERE id=$1', [idParam(req)]);
  if (!r.rowCount) throw new AppError(404, 'Customer not found');
  res.json(r.rows[0]);
}));

customersRouter.put('/:id', ah(async (req, res) => {
  const id = idParam(req);
  const b = customerSchema.omit({ opening_balance: true }).parse(req.body);
  const r = await pool.query('UPDATE customers SET name=$2,village=$3,phone=$4,updated_at=now() WHERE id=$1 RETURNING id', [id, b.name, b.village, b.phone]);
  if (!r.rowCount) throw new AppError(404, 'Customer not found');
  res.json((await pool.query('SELECT * FROM customer_summary WHERE id=$1', [id])).rows[0]);
}));

customersRouter.delete('/:id', ah(async (req, res) => {
  const id = idParam(req);
  const n = await pool.query('SELECT COUNT(*)::int AS n FROM bills WHERE customer_id=$1', [id]);
  if (n.rows[0].n > 0) throw new AppError(409, 'This customer has saved bills and cannot be deleted');
  const r = await pool.query('DELETE FROM customers WHERE id=$1', [id]);
  if (!r.rowCount) throw new AppError(404, 'Customer not found');
  res.json({ ok: true });
}));

// Transaction history (ledger) with running balance
customersRouter.get('/:id/ledger', ah(async (req, res) => {
  const id = idParam(req);
  const r = await pool.query(
    `SELECT l.id, l.entry_date, l.entry_type, l.amount, l.note, l.bill_id, b.bill_no,
            SUM(l.amount) OVER (ORDER BY l.entry_date, l.id)::text AS running_balance
     FROM ledger l LEFT JOIN bills b ON b.id = l.bill_id
     WHERE l.customer_id = $1 ORDER BY l.entry_date, l.id`, [id]);
  res.json(r.rows);
}));

// Payment received outside a bill
customersRouter.post('/:id/payments', ah(async (req, res) => {
  const id = idParam(req);
  const b = z.object({ amount: z.union([z.string(), z.number()]), date: dateQ.refine((d) => !!d, 'Date required'), note: z.string().max(200).default('') }).parse(req.body);
  const amt = parsePaise(b.amount, 'Payment amount');
  if (amt <= 0n) throw new AppError(400, 'Payment amount must be greater than zero');
  const exists = await pool.query('SELECT 1 FROM customers WHERE id=$1', [id]);
  if (!exists.rowCount) throw new AppError(404, 'Customer not found');
  await pool.query(`INSERT INTO ledger (customer_id,entry_type,entry_date,amount,note) VALUES ($1,'payment',$2,$3,$4)`,
    [id, b.date, fmt(-amt), b.note || 'Payment received']);
  res.status(201).json((await pool.query('SELECT * FROM customer_summary WHERE id=$1', [id])).rows[0]);
}));
