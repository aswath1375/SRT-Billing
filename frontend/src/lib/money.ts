/**
 * Decimal-safe money maths for the browser. Same rules as the server (backend/src/money.ts):
 * everything is BigInt paise, bags in hundredths, weight in thousandths of a kilogram.
 * No floating point is used.
 */
export type Paise = bigint;

/** Parse user text. Returns null when invalid, 0n when blank. */
export function parseScaled(text: string, decimals: number, allowNegative = false): bigint | null {
  const s = (text ?? '').replace(/[,\s\u20b9]/g, '');
  if (s === '') return 0n;
  const m = /^(-)?(\d+)?(?:\.(\d*))?$/.exec(s);
  if (!m || (m[2] === undefined && !m[3])) return null;
  if (m[1] && !allowNegative) return null;
  const frac = m[3] ?? '';
  if (frac.length > decimals) return null;
  const v = BigInt((m[2] ?? '0') + frac.padEnd(decimals, '0'));
  return m[1] ? -v : v;
}
export const isBlank = (t: string) => (t ?? '').trim() === '';
// Weight is scaled to thousandths of a kilogram; the divisor only reverses that internal scale.
export const lineAmount = (ratePaisePerKg: bigint, weightMilliKg: bigint): bigint =>
  (ratePaisePerKg * weightMilliKg + 500n) / 1000n;

export interface RowIn { rate: string; name: string; weight: string; bags: string }
export interface RowOut { status: 'blank' | 'ok' | 'error'; amount: bigint; message?: string }

export function calcRow(r: RowIn): RowOut {
  const blank = isBlank(r.rate) && isBlank(r.bags) && isBlank(r.name) && isBlank(r.weight);
  if (blank) return { status: 'blank', amount: 0n };
  const rate = parseScaled(r.rate, 2), bags = parseScaled(r.bags, 2), wt = parseScaled(r.weight, 3);
  if (rate === null) return { status: 'error', amount: 0n, message: 'Invalid rate' };
  if (bags === null) return { status: 'error', amount: 0n, message: 'Invalid bags' };
  if (wt === null) return { status: 'error', amount: 0n, message: 'Invalid weight' };
  if (isBlank(r.rate) || isBlank(r.weight)) return { status: 'error', amount: 0n, message: 'Enter both rate and weight' };
  return { status: 'ok', amount: lineAmount(rate, wt) };
}

export interface BillCalc {
  rows: RowOut[]; billTotal: bigint; totalBags: bigint; totalWeight: bigint;
  previous: bigint; payment: bigint; balance: bigint; errors: string[];
}
export function calcBill(rows: RowIn[], prevText: string, payText: string): BillCalc {
  const out = rows.map(calcRow);
  let billTotal = 0n, totalBags = 0n, totalWeight = 0n;
  const errors: string[] = [];
  out.forEach((o, i) => {
    if (o.status === 'error') errors.push(`Row ${i + 1}: ${o.message}`);
    if (o.status === 'ok') {
      billTotal += o.amount;
      totalBags += parseScaled(rows[i].bags, 2) ?? 0n;
      totalWeight += parseScaled(rows[i].weight, 3) ?? 0n;
    }
  });
  const prev = parseScaled(prevText, 2, true), pay = parseScaled(payText, 2);
  if (prev === null) errors.push('Previous balance is not a valid amount');
  if (pay === null) errors.push('Payment is not a valid amount');
  const previous = prev ?? 0n, payment = pay ?? 0n;
  return { rows: out, billTotal, totalBags, totalWeight, previous, payment, balance: previous + billTotal - payment, errors };
}

/** Indian digit grouping 1,15,920 */
export function groupIN(s: string): string {
  if (s.length <= 3) return s;
  let head = s.slice(0, -3), out = ',' + s.slice(-3);
  while (head.length > 2) { out = ',' + head.slice(-2) + out; head = head.slice(0, -2); }
  return head + out;
}
export function fmtNum(p: bigint, decimals = 2): string {
  const neg = p < 0n; const a = neg ? -p : p;
  const base = 10n ** BigInt(decimals);
  const frac = decimals ? '.' + (a % base).toString().padStart(decimals, '0') : '';
  return (neg ? '-' : '') + groupIN((a / base).toString()) + frac;
}
export const fmtINR = (p: bigint) => (p < 0n ? '-₹' : '₹') + fmtNum(p < 0n ? -p : p);
/** Bags / quantity: 90 or 2.5 */
export function fmtQty(p: bigint, decimals = 2): string {
  const s = fmtNum(p, decimals).replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
  return s;
}
/** Server decimal strings ("29360.00") -> bigint paise */
export const fromServer = (s: string | number | null | undefined, decimals = 2): bigint => parseScaled(String(s ?? '0'), decimals, true) ?? 0n;
export const inrFromServer = (s: string | number | null | undefined) => fmtINR(fromServer(s));
export const numFromServer = (s: string | number | null | undefined) => fmtNum(fromServer(s));

/** Keep only characters that can be part of a decimal number while typing. */
export function cleanDecimal(v: string, decimals: number, negative = false): string {
  let s = v.replace(negative ? /[^0-9.-]/g : /[^0-9.]/g, '');
  if (negative) s = (s.startsWith('-') ? '-' : '') + s.replace(/-/g, '');
  const i = s.indexOf('.');
  if (i >= 0) s = s.slice(0, i + 1) + s.slice(i + 1).replace(/\./g, '').slice(0, decimals);
  return s.slice(0, 16);
}
export const ddmmyy = (iso: string) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(2, 4)}` : iso);
export const ddmmyyyy = (iso: string) => (iso && /^\d{4}-\d{2}-\d{2}/.test(iso) ? `${iso.slice(8, 10)}-${iso.slice(5, 7)}-${iso.slice(0, 4)}` : iso);
export const todayIST = () => new Date(Date.now() + 5.5 * 3600_000).toISOString().slice(0, 10);
