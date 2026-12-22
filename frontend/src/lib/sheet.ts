import { BillFull } from './api';
import { BillCalc, RowIn, fmtNum, fmtQty, fromServer, parseScaled } from './money';
import { SheetData } from '../components/BillSheet';

const rateTxt = (s: string) => fmtNum(fromServer(s));
const wtTxt = (s: string) => fmtQty(fromServer(s, 3), 3);
const bagTxt = (s: string) => fmtQty(fromServer(s));

export function sheetFromBill(b: BillFull): SheetData {
  return {
    bill_no: b.bill_no, date: b.bill_date, customer_name: b.customer_name, village: b.village,
    items: b.items.map((i) => ({ rate: rateTxt(i.rate), name: i.vegetable_name, weight: wtTxt(i.weight), bags: bagTxt(i.bags), amount: fmtNum(fromServer(i.amount)) })),
    total_weight: wtTxt(b.total_weight), total_bags: bagTxt(b.total_bags), total_amount: fmtNum(fromServer(b.bill_total)),
    previous: fmtNum(fromServer(b.previous_balance)), payment: fmtNum(fromServer(b.payment)), balance: fmtNum(fromServer(b.total_balance)),
  };
}

/** Live (unsaved) bill from the form */
export function sheetFromForm(meta: { bill_no: string; date: string; customer_name: string; village: string }, rows: RowIn[], c: BillCalc): SheetData {
  const items: SheetData['items'] = [];
  rows.forEach((r, i) => {
    if (c.rows[i].status !== 'ok') return;
    items.push({ rate: fmtNum(parseRate(r.rate)), name: r.name, weight: r.weight || '0', bags: r.bags, amount: fmtNum(c.rows[i].amount) });
  });
  return { ...meta, items, total_weight: fmtQty(c.totalWeight, 3), total_bags: fmtQty(c.totalBags), total_amount: fmtNum(c.billTotal),
    previous: fmtNum(c.previous), payment: fmtNum(c.payment), balance: fmtNum(c.balance) };
}
const parseRate = (s: string) => parseScaled(s, 2) ?? 0n;
