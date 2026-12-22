import fs from 'fs';
import path from 'path';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { createApp } from '../src/app';
import { pool } from '../src/db';
import { ensureAdmin } from '../src/auth';

const app = createApp();
const T = 'தக்காளி';
let token = '';
const auth = () => ({ Authorization: `Bearer ${token}` });
const get = (u: string) => request(app).get(u).set(auth());
const post = (u: string, b: unknown) => request(app).post(u).set(auth()).send(b as object);
const put = (u: string, b: unknown) => request(app).put(u).set(auth()).send(b as object);
const del = (u: string) => request(app).delete(u).set(auth());

const exampleItems = [
  { vegetable_name: T, rate: '310', weight: '43', bags: '43' }, { vegetable_name: T, rate: '350', weight: '23', bags: '23' },
  { vegetable_name: T, rate: '350', weight: '3', bags: '3' }, { vegetable_name: T, rate: '330', weight: '21', bags: '21' }];

beforeAll(async () => {
  await pool.query('DROP VIEW IF EXISTS customer_summary; DROP TABLE IF EXISTS ledger, bill_items, bills, vegetables, customers, admins CASCADE');
  await pool.query(fs.readFileSync(path.resolve(__dirname, '../../database/schema.sql'), 'utf8'));
  await pool.query(fs.readFileSync(path.resolve(__dirname, '../../database/seed.sql'), 'utf8'));
  await ensureAdmin();
});
afterAll(async () => { await pool.end(); });

describe('auth', () => {
  it('blocks anonymous access', async () => {
    expect((await request(app).get('/api/bills')).status).toBe(401);
    expect((await request(app).get('/api/customers')).status).toBe(401);
  });
  it('rejects wrong password, accepts right one', async () => {
    expect((await request(app).post('/api/auth/login').send({ username: 'admin', password: 'nope' })).status).toBe(401);
    const r = await request(app).post('/api/auth/login').send({ username: 'admin', password: 'TestPass12345' });
    expect(r.status).toBe(200);
    token = r.body.token;
    expect((await get('/api/auth/me')).body.username).toBe('admin');
  });
});

describe('customers, bills and balances', () => {
  let cid = 0, billId = 0;
  it('creates a customer with opening balance; duplicate is rejected', async () => {
    const r = await post('/api/customers', { name: 'SELVAN KUTTI', village: 'KANEIVADI', opening_balance: '86560' });
    expect(r.status).toBe(201);
    cid = r.body.id;
    expect(r.body.outstanding).toBe('86560.00');
    expect((await post('/api/customers', { name: ' selvan kutti ', village: 'kaneivadi' })).status).toBe(409);
    expect((await post('/api/customers', { name: '' })).status).toBe(400);
  });

  it('saves the example bill: amounts, totals and final balance', async () => {
    const nn = await get('/api/bills/next-number');
    expect(nn.body.bill_no).toBe(1);
    const r = await post('/api/bills', { bill_date: '2026-12-03', customer_id: cid, previous_balance: '86560', payment: '0', items: exampleItems });
    expect(r.status).toBe(201);
    billId = r.body.id;
    expect(r.body.items.map((i: { amount: string }) => i.amount)).toEqual(['13330.00', '8050.00', '1050.00', '6930.00']);
    expect(r.body.bill_total).toBe('29360.00');
    expect(r.body.total_bags).toBe('90.00');
    expect(r.body.total_balance).toBe('115920.00');
    expect(r.body.bill_no).toBe(1);
    const c = await get(`/api/customers/${cid}`);
    expect(c.body.outstanding).toBe('115920.00');
    expect(c.body.total_purchases).toBe('29360.00');
  });

  it('ignores amounts sent by the browser (server recalculates)', async () => {
    const r = await post('/api/bills', { bill_date: '2026-12-03', customer_id: cid, previous_balance: '115920', payment: '0',
      items: [{ vegetable_name: T, rate: '100', weight: '2', amount: '999999' }] });
    expect(r.body.items[0].amount).toBe('200.00');
    await del(`/api/bills/${r.body.id}`);
  });

  it('rejects duplicate bill numbers and invalid input', async () => {
    const dup = await post('/api/bills', { bill_no: 1, bill_date: '2026-12-04', customer_id: cid, previous_balance: '0', payment: '0', items: exampleItems });
    expect(dup.status).toBe(409);
    expect((await post('/api/bills', { bill_date: '2026-13-45', customer_id: cid, items: exampleItems })).status).toBe(400);
    expect((await post('/api/bills', { bill_date: '2026-12-04', customer_id: cid, items: [] })).status).toBe(400);
    expect((await post('/api/bills', { bill_date: '2026-12-04', customer_id: cid, items: [{ rate: 'x', bags: '1' }] })).status).toBe(400);
    expect((await post('/api/bills', { bill_date: '2026-12-04', customer_id: cid, items: [{ rate: '10', bags: '1' }] })).status).toBe(400);
    expect((await post('/api/bills', { bill_date: '2026-12-04', customer_id: 99999, items: exampleItems })).status).toBe(404);
    expect((await get('/api/bills')).body.total).toBe(1);   // failed saves left nothing behind
  });

  it('editing a bill (add payment) updates the customer balance', async () => {
    const r = await put(`/api/bills/${billId}`, { bill_date: '2026-12-03', customer_id: cid, previous_balance: '86560', payment: '20000', items: exampleItems });
    expect(r.status).toBe(200);
    expect(r.body.total_balance).toBe('95920.00');
    expect((await get(`/api/customers/${cid}`)).body.outstanding).toBe('95920.00');
    expect((await get(`/api/customers/${cid}`)).body.total_payments).toBe('20000.00');
  });

  it('a hand-typed previous balance is honoured in the ledger', async () => {
    const r = await post('/api/bills', { bill_date: '2026-12-05', customer_id: cid, previous_balance: '100000', payment: '0',
      items: [{ vegetable_name: T, rate: '10', weight: '5', bags: '5' }] });
    expect(r.body.total_balance).toBe('100050.00');
    expect((await get(`/api/customers/${cid}`)).body.outstanding).toBe('100050.00');
    await del(`/api/bills/${r.body.id}`);
    expect((await get(`/api/customers/${cid}`)).body.outstanding).toBe('95920.00');
  });

  it('records a standalone payment and shows history', async () => {
    const r = await post(`/api/customers/${cid}/payments`, { amount: '5920', date: '2026-12-06', note: 'cash' });
    expect(r.status).toBe(201);
    expect(r.body.outstanding).toBe('90000.00');
    expect((await post(`/api/customers/${cid}/payments`, { amount: '0', date: '2026-12-06' })).status).toBe(400);
    const led = await get(`/api/customers/${cid}/ledger`);
    expect(led.body.at(-1).running_balance).toBe('90000.00');
    const pays = await get('/api/reports/payments');
    expect(pays.body.length).toBe(2);
  });

  it('auto-numbers bills uniquely under concurrent saves', async () => {
    const c2 = (await post('/api/customers', { name: 'CONCURRENT', village: 'X' })).body.id;
    const rs = await Promise.all(Array.from({ length: 8 }, () =>
      post('/api/bills', { bill_date: '2026-12-07', customer_id: c2, previous_balance: '0', payment: '0', items: [{ vegetable_name: T, rate: '1', weight: '1', bags: '1' }] })));
    expect(rs.every((r) => r.status === 201)).toBe(true);
    const nos = rs.map((r) => r.body.bill_no);
    expect(new Set(nos).size).toBe(8);
    // every bill above prints previous balance 0, so the ledger ends equal to the last printed balance (1.00); no lost updates
    expect((await get(`/api/customers/${c2}`)).body.outstanding).toBe('1.00');
  });

  it('searches and filters bills', async () => {
    expect((await get('/api/bills?q=selvan')).body.total).toBe(1);
    expect((await get('/api/bills?q=1')).body.rows[0].bill_no).toBe(1);
    expect((await get('/api/bills?from=2026-12-07&to=2026-12-07')).body.total).toBe(8);
    expect((await get('/api/bills?from=2030-01-01')).body.total).toBe(0);
  });

  it('dashboard and reports add up', async () => {
    const d = (await get('/api/dashboard')).body;
    expect(d.recent_bills.length).toBeGreaterThan(0);
    const daily = (await get('/api/reports/sales?period=daily')).body;
    const day = daily.find((x: { period: string }) => x.period === '2026-12-03');
    expect(day.sales).toBe('29360.00'); expect(day.payments).toBe('20000.00');
    const monthly = (await get('/api/reports/sales?period=monthly')).body;
    expect(monthly.find((x: { period: string }) => x.period === '2026-12').bills).toBe(9);
    const out = (await get('/api/reports/outstanding')).body;
    expect(out.find((x: { name: string }) => x.name === 'SELVAN KUTTI').outstanding).toBe('90000.00');
  });

  it('exports Excel files and a JSON backup', async () => {
    for (const u of ['/api/export/bills.xlsx', '/api/export/customers.xlsx', '/api/export/sales.xlsx?period=monthly']) {
      const r = await get(u).buffer(true).parse((res, cb) => { const ch: Buffer[] = []; res.on('data', (d: Buffer) => ch.push(d)); res.on('end', () => cb(null, Buffer.concat(ch))); });
      expect(r.status).toBe(200);
      expect(r.headers['content-type']).toContain('spreadsheetml');
      expect((r.body as Buffer).slice(0, 2).toString()).toBe('PK');
    }
    const b = await get('/api/admin/backup');
    expect(b.status).toBe(200);
    const j = JSON.parse(b.text);
    expect(j.bills.length).toBe(9); expect(j.customers.length).toBe(2); expect(j.admins).toBeUndefined();
  });

  it('deleting a bill restores balances; customers with bills cannot be deleted', async () => {
    expect((await del(`/api/customers/${cid}`)).status).toBe(409);
    expect((await del(`/api/bills/${billId}`)).status).toBe(200);
    expect((await get(`/api/customers/${cid}`)).body.outstanding).toBe('80640.00'); // opening 86,560 - standalone payment 5,920
    expect((await del(`/api/bills/${billId}`)).status).toBe(404);
  });
});
