import { AppError } from './errors';

/**
 * Decimal-safe money maths. Amounts/rates use BigInt paise, bags use hundredths, and weight uses
 * thousandths of a kilogram. No floating point is ever used.
 */
export type Paise = bigint;

function parseScaled(v: unknown, decimals: number, field: string, opts: { negative?: boolean; maxAbs: bigint }): bigint {
  let s = typeof v === 'number' ? (Number.isFinite(v) ? String(v) : '') : String(v ?? '');
  s = s.replace(/[,\s\u20b9]/g, '');
  if (s === '') s = '0';
  if (/e/i.test(s)) throw new AppError(400, `${field}: invalid number`);
  const m = /^(-)?(\d+)(?:\.(\d+))?$/.exec(s);
  if (!m) throw new AppError(400, `${field}: invalid number`);
  const neg = !!m[1];
  const frac = m[3] ?? '';
  if (frac.length > decimals) throw new AppError(400, `${field}: at most ${decimals} decimal places allowed`);
  if (neg && !opts.negative) throw new AppError(400, `${field}: cannot be negative`);
  const scaled = BigInt(m[2] + frac.padEnd(decimals, '0'));
  if (scaled > opts.maxAbs) throw new AppError(400, `${field}: value too large`);
  return neg ? -scaled : scaled;
}

const R = (n: number, d: number) => BigInt(n) * 10n ** BigInt(d);
export const parseRate    = (v: unknown, f = 'Rate')    => parseScaled(v, 2, f, { maxAbs: R(1_000_000, 2) });
export const parseBags    = (v: unknown, f = 'Bags')    => parseScaled(v, 2, f, { maxAbs: R(100_000, 2) });
export const parseWeight  = (v: unknown, f = 'Weight')  => parseScaled(v, 3, f, { maxAbs: R(1_000_000_000, 3) });
export const parsePaise   = (v: unknown, f = 'Amount', negative = false) =>
  parseScaled(v, 2, f, { negative, maxAbs: R(900_000_000_000, 2) });

/** amount = rate per kg x weight in kg, rounded half-up to the paisa. */
export function lineAmount(ratePaisePerKg: bigint, weightMilliKg: bigint): Paise {
  // Weight is scaled to thousandths of a kilogram; divide only to reverse that internal scale.
  return (ratePaisePerKg * weightMilliKg + 500n) / 1000n;
}

export function fmt(p: bigint, decimals = 2): string {
  const neg = p < 0n;
  const a = neg ? -p : p;
  const base = 10n ** BigInt(decimals);
  const whole = (a / base).toString();
  const frac = (a % base).toString().padStart(decimals, '0');
  return `${neg ? '-' : ''}${whole}.${frac}`;
}
export const MAX_TOTAL: Paise = R(900_000_000_000, 2);
