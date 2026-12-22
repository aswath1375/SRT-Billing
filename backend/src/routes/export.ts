import { Router, Response } from 'express';
import ExcelJS from 'exceljs';
import { z } from 'zod';
import { pool } from '../db';
import { ah, dateQ } from './util';
import { buildBillWhere, listFilter } from './bills';
import { salesReport } from './misc';

export const exportRouter = Router();
const num = (s: string | number | null) => (s === null || s === undefined ? 0 : Number(s));

async function send(res: Response, wb: ExcelJS.Workbook, name: string) {
  res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
  res.setHeader('Content-Disposition', `attachment; filename="${name}"`);
  await wb.xlsx.write(res);
  res.end();
}
function sheet(wb: ExcelJS.Workbook, title: string, cols: { header: string; key: string; width: number; money?: boolean }[]) {
  const ws = wb.addWorksheet(title);
  ws.columns = cols.map((c) => ({ header: c.header, key: c.key, width: c.width, style: c.money ? { numFmt: '#,##,##0.00' } : {} }));
  ws.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  ws.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1F5A2E' } };
  ws.views = [{ state: 'frozen', ySplit: 1 }];
  return ws;
}

exportRouter.get('/bills.xlsx', ah(async (req, res) => {
  const f = listFilter.partial({ page: true, limit: true }).parse(req.query);
  const w = buildBillWhere({ ...f, page: 1, limit: 1 });
  const r = await pool.query(`SELECT * FROM bills b ${w.sql} ORDER BY b.bill_date, b.bill_no`, w.params);
  const wb = new ExcelJS.Workbook();
  const ws = sheet(wb, 'Bills', [
    { header: 'Bill No', key: 'bill_no', width: 10 }, { header: 'Date', key: 'bill_date', width: 12 },
    { header: 'Customer', key: 'customer_name', width: 26 }, { header: 'Village', key: 'village', width: 20 },
    { header: 'Bags', key: 'total_bags', width: 10 }, { header: 'Previous Balance', key: 'previous_balance', width: 16, money: true },
    { header: 'Bill Amount', key: 'bill_total', width: 14, money: true }, { header: 'Payment', key: 'payment', width: 14, money: true },
    { header: 'Total Balance', key: 'total_balance', width: 16, money: true }]);
  r.rows.forEach((b) => ws.addRow({ ...b, bill_no: Number(b.bill_no), total_bags: num(b.total_bags), previous_balance: num(b.previous_balance),
    bill_total: num(b.bill_total), payment: num(b.payment), total_balance: num(b.total_balance) }));
  const items = await pool.query(
    `SELECT b.bill_no,b.bill_date,b.customer_name,i.vegetable_name,i.rate,i.weight,i.bags,i.amount
     FROM bill_items i JOIN bills b ON b.id=i.bill_id ${w.sql} ORDER BY b.bill_date,b.bill_no,i.line_no`, w.params);
  const wi = sheet(wb, 'Bill Items', [
    { header: 'Bill No', key: 'bill_no', width: 10 }, { header: 'Date', key: 'bill_date', width: 12 }, { header: 'Customer', key: 'customer_name', width: 26 },
    { header: 'Vegetable', key: 'vegetable_name', width: 20 }, { header: 'Rate', key: 'rate', width: 10, money: true },
    { header: 'Weight', key: 'weight', width: 10 }, { header: 'Bags', key: 'bags', width: 10 }, { header: 'Amount', key: 'amount', width: 14, money: true }]);
  items.rows.forEach((i) => wi.addRow({ ...i, bill_no: Number(i.bill_no), rate: num(i.rate), weight: num(i.weight), bags: num(i.bags), amount: num(i.amount) }));
  await send(res, wb, 'srt-bills.xlsx');
}));

exportRouter.get('/customers.xlsx', ah(async (_req, res) => {
  const r = await pool.query('SELECT * FROM customer_summary ORDER BY name');
  const wb = new ExcelJS.Workbook();
  const ws = sheet(wb, 'Customers', [
    { header: 'Customer', key: 'name', width: 26 }, { header: 'Village', key: 'village', width: 20 }, { header: 'Phone', key: 'phone', width: 14 },
    { header: 'Opening Balance', key: 'opening_balance', width: 16, money: true }, { header: 'Total Purchases', key: 'total_purchases', width: 16, money: true },
    { header: 'Total Payments', key: 'total_payments', width: 16, money: true }, { header: 'Outstanding', key: 'outstanding', width: 16, money: true }]);
  r.rows.forEach((c) => ws.addRow({ ...c, opening_balance: num(c.opening_balance), total_purchases: num(c.total_purchases),
    total_payments: num(c.total_payments), outstanding: num(c.outstanding) }));
  await send(res, wb, 'srt-customer-outstanding.xlsx');
}));

exportRouter.get('/sales.xlsx', ah(async (req, res) => {
  const q = z.object({ period: z.enum(['daily', 'monthly']).default('daily'), from: dateQ, to: dateQ }).parse(req.query);
  const rows = await salesReport(q.period, q.from, q.to);
  const wb = new ExcelJS.Workbook();
  const ws = sheet(wb, q.period === 'daily' ? 'Daily Sales' : 'Monthly Sales', [
    { header: q.period === 'daily' ? 'Date' : 'Month', key: 'period', width: 14 }, { header: 'Bills', key: 'bills', width: 8 },
    { header: 'Bags', key: 'bags', width: 10 }, { header: 'Sales', key: 'sales', width: 16, money: true }, { header: 'Payments Received', key: 'payments', width: 18, money: true }]);
  rows.forEach((x) => ws.addRow({ ...x, bags: num(x.bags), sales: num(x.sales), payments: num(x.payments) }));
  await send(res, wb, `srt-${q.period}-sales.xlsx`);
}));
