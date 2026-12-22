import { PoolClient } from 'pg';
import { z } from 'zod';
import { AppError } from '../errors';
import { Db } from '../db';
import { config } from '../config';
import { MAX_TOTAL, fmt, lineAmount, parseBags, parsePaise, parseRate, parseWeight } from '../money';

const num = z.union([z.string(), z.number()]);
const dateStr = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD').refine((d) => {
  const dt = new Date(d + 'T00:00:00Z');
  return !isNaN(dt.getTime()) && dt.toISOString().slice(0, 10) === d;
}, 'Invalid date');

export const billSchema = z.object({
  bill_no: z.coerce.number().int().positive().max(2_000_000_000).optional(),
  bill_date: dateStr,
  customer_id: z.coerce.number().int().positive(),
  customer_name: z.string().trim().max(120).optional(),
  village: z.string().trim().max(120).optional(),
  previous_balance: num.default('0'),
  payment: num.default('0'),
  notes: z.string().max(500).default(''),
  items: z.array(z.object({
    vegetable_name: z.string().trim().max(100).default(''),
    rate: num,
    weight: z.union([z.string().trim().min(1, 'Weight is required'), z.number().finite()]),
    bags: num.default('0'),
  })).min(1, 'Add at least one vegetable row').max(200),
});
export type BillInput = z.infer<typeof billSchema>;

export interface ComputedBill {
  items: { line_no: number; vegetable_name: string; rate: bigint; weight: bigint; bags: bigint; amount: bigint }[];
  billTotal: bigint; totalBags: bigint; totalWeight: bigint;
  previous: bigint; payment: bigint; totalBalance: bigint;
}

/** Pure calculation - the server never trusts amounts sent by the browser. */
export function computeBill(input: BillInput): ComputedBill {
  let billTotal = 0n, totalBags = 0n, totalWeight = 0n;
  const items = input.items.map((it, i) => {
    const n = i + 1;
    const rate = parseRate(it.rate, `Row ${n} rate`);
    const bags = parseBags(it.bags, `Row ${n} bags`);
    const weight = parseWeight(it.weight, `Row ${n} weight`);
    const amount = lineAmount(rate, weight);
    billTotal += amount; totalBags += bags; totalWeight += weight;
    return { line_no: n, vegetable_name: it.vegetable_name, rate, weight, bags, amount };
  });
  if (billTotal > MAX_TOTAL) throw new AppError(400, 'Bill total is too large');
  const previous = parsePaise(input.previous_balance, 'Previous balance', true);
  const payment = parsePaise(input.payment, 'Payment');
  return { items, billTotal, totalBags, totalWeight, previous, payment, totalBalance: previous + billTotal - payment };
}

export async function customerOutstanding(db: Db, customerId: number): Promise<bigint> {
  const r = await db.query(`SELECT COALESCE(SUM(amount),0)::text AS s FROM ledger WHERE customer_id=$1`, [customerId]);
  return parsePaise(r.rows[0].s, 'Outstanding', true);
}

async function nextBillNo(c: PoolClient): Promise<number> {
  await c.query('SELECT pg_advisory_xact_lock(7001)');
  const r = await c.query('SELECT MAX(bill_no) AS m FROM bills');
  return r.rows[0].m ? Number(r.rows[0].m) + 1 : config.startBillNo;
}
export async function peekNextBillNo(db: Db): Promise<number> {
  const r = await db.query('SELECT MAX(bill_no) AS m FROM bills');
  return r.rows[0].m ? Number(r.rows[0].m) + 1 : config.startBillNo;
}

async function writeLedger(c: PoolClient, billId: number, customerId: number, date: string, billNo: number,
                           adjustment: bigint, total: bigint, payment: bigint) {
  const ins = (type: string, amount: bigint, note: string) =>
    c.query(`INSERT INTO ledger (customer_id,bill_id,entry_type,entry_date,amount,note) VALUES ($1,$2,$3,$4,$5,$6)`,
      [customerId, billId, type, date, fmt(amount), note]);
  if (adjustment !== 0n) await ins('adjustment', adjustment, `Previous balance correction (Bill ${billNo})`);
  await ins('bill', total, `Bill ${billNo}`);
  if (payment > 0n) await ins('payment', -payment, `Payment with Bill ${billNo}`);
}

async function writeItems(c: PoolClient, billId: number, comp: ComputedBill) {
  for (const it of comp.items) {
    await c.query(
      `INSERT INTO bill_items (bill_id,line_no,vegetable_name,rate,weight,bags,amount) VALUES ($1,$2,$3,$4,$5,$6,$7)`,
      [billId, it.line_no, it.vegetable_name, fmt(it.rate), fmt(it.weight, 3), fmt(it.bags), fmt(it.amount)]);
  }
}

async function loadCustomer(c: PoolClient, id: number) {
  const r = await c.query('SELECT id,name,village FROM customers WHERE id=$1 FOR UPDATE', [id]);
  if (!r.rowCount) throw new AppError(404, 'Customer not found');
  return r.rows[0] as { id: number; name: string; village: string };
}

export async function createBill(c: PoolClient, input: BillInput) {
  const comp = computeBill(input);
  const cust = await loadCustomer(c, input.customer_id);          // row lock: serialises bills per customer
  const billNo = input.bill_no ?? (await nextBillNo(c));
  const outstanding = await customerOutstanding(c, cust.id);
  const adjustment = comp.previous - outstanding;                  // keeps ledger equal to the printed balance
  const r = await c.query(
    `INSERT INTO bills (bill_no,bill_date,customer_id,customer_name,village,previous_balance,bill_total,payment,
                        total_balance,total_weight,total_bags,adjustment,notes)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13) RETURNING id`,
    [billNo, input.bill_date, cust.id, input.customer_name || cust.name, input.village ?? cust.village,
     fmt(comp.previous), fmt(comp.billTotal), fmt(comp.payment), fmt(comp.totalBalance),
     fmt(comp.totalWeight, 3), fmt(comp.totalBags), fmt(adjustment), input.notes]);
  const id = r.rows[0].id as number;
  await writeItems(c, id, comp);
  await writeLedger(c, id, cust.id, input.bill_date, billNo, adjustment, comp.billTotal, comp.payment);
  return id;
}

export async function updateBill(c: PoolClient, id: number, input: BillInput) {
  const old = (await c.query('SELECT * FROM bills WHERE id=$1 FOR UPDATE', [id])).rows[0];
  if (!old) throw new AppError(404, 'Bill not found');
  const comp = computeBill(input);
  const cust = await loadCustomer(c, input.customer_id);
  const billNo = input.bill_no ?? old.bill_no;
  await c.query('DELETE FROM ledger WHERE bill_id=$1', [id]);
  await c.query('DELETE FROM bill_items WHERE bill_id=$1', [id]);
  let adjustment: bigint;
  if (cust.id === old.customer_id) {
    adjustment = parsePaise(old.adjustment, 'adj', true) + (comp.previous - parsePaise(old.previous_balance, 'prev', true));
  } else {
    adjustment = comp.previous - (await customerOutstanding(c, cust.id));
  }
  await c.query(
    `UPDATE bills SET bill_no=$2,bill_date=$3,customer_id=$4,customer_name=$5,village=$6,previous_balance=$7,
            bill_total=$8,payment=$9,total_balance=$10,total_weight=$11,total_bags=$12,adjustment=$13,notes=$14,updated_at=now()
     WHERE id=$1`,
    [id, billNo, input.bill_date, cust.id, input.customer_name || cust.name, input.village ?? cust.village,
     fmt(comp.previous), fmt(comp.billTotal), fmt(comp.payment), fmt(comp.totalBalance),
     fmt(comp.totalWeight, 3), fmt(comp.totalBags), fmt(adjustment), input.notes]);
  await writeItems(c, id, comp);
  await writeLedger(c, id, cust.id, input.bill_date, billNo, adjustment, comp.billTotal, comp.payment);
}

export async function getBill(db: Db, id: number) {
  const b = await db.query('SELECT * FROM bills WHERE id=$1', [id]);
  if (!b.rowCount) throw new AppError(404, 'Bill not found');
  const items = await db.query(
    'SELECT line_no,vegetable_name,rate,weight,bags,amount FROM bill_items WHERE bill_id=$1 ORDER BY line_no', [id]);
  return { ...b.rows[0], items: items.rows };
}
