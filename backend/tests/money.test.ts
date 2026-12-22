import { describe, expect, it } from 'vitest';
import { billSchema, computeBill } from '../src/services/billing';
import { fmt, lineAmount } from '../src/money';

const T = 'தக்காளி';
const base = { bill_date: '2026-12-03', customer_id: 1, notes: '' };

describe('bill calculation (decimal safe)', () => {
  it('requires kilogram weight and defaults bags independently', () => {
    const parsed = billSchema.parse({ ...base, previous_balance: '0', payment: '0', items: [{ rate: '10', weight: '10' }] });
    expect(parsed.items[0].bags).toBe('0');
    expect(() => billSchema.parse({ ...base, previous_balance: '0', payment: '0', items: [{ rate: '10', bags: '1' }] })).toThrow();
  });
  it('calculates the requested rate-per-kilogram examples independently of bags', () => {
    const inputs = [
      ['10', '1', '0', '10.00'],
      ['10', '10', '1', '100.00'],
      ['10', '100', '2', '1000.00'],
      ['10', '1000', '3', '10000.00'],
      ['50', '1000', '0', '50000.00'],
    ];
    const c = computeBill({ ...base, previous_balance: '0', payment: '0', items: inputs.map(([rate, weight, bags]) => ({
      vegetable_name: T, rate, weight, bags,
    })) });
    expect(c.items.map((i) => fmt(i.amount))).toEqual(inputs.map((i) => i[3]));
    expect(fmt(c.billTotal)).toBe('61110.00');
  });
  it('multiplies decimal rate and kilogram weight with half-up paisa rounding', () => {
    const c = computeBill({ ...base, previous_balance: '0', payment: '0', items: [
      { vegetable_name: T, rate: '12.34', weight: '1.25', bags: '' },
      { vegetable_name: T, rate: '10', weight: '10', bags: '1' },
    ] });
    expect(c.items.map((i) => fmt(i.amount))).toEqual(['15.43', '100.00']);
    expect(fmt(c.billTotal)).toBe('115.43');
  });
  it('handles payment and a negative (advance) previous balance', () => {
    const c = computeBill({ ...base, previous_balance: '-500.50', payment: '1000', items: [{ vegetable_name: T, rate: '10.10', weight: '3', bags: '3' }] });
    expect(fmt(c.billTotal)).toBe('30.30');
    expect(fmt(c.totalBalance)).toBe('-1470.20');
  });
  it('avoids floating point errors (0.1 + 0.2 style)', () => {
    const c = computeBill({ ...base, previous_balance: '0.1', payment: '0', items: [{ vegetable_name: '', rate: '0.20', weight: '1', bags: '1' }] });
    expect(fmt(c.totalBalance)).toBe('0.30');
    expect(lineAmount(1999n, 10500n)).toBe(20990n); // 19.99 x 10.5 kg = 209.895 -> 209.90 (half-up)
  });
  it('accepts commas / rupee signs and rejects bad input', () => {
    expect(fmt(computeBill({ ...base, previous_balance: '₹1,15,920.00', payment: '0', items: [{ vegetable_name: '', rate: '1', weight: '1', bags: '1' }] }).previous)).toBe('115920.00');
    const bad = (rate: string, bags = '1') => () => computeBill({ ...base, previous_balance: '0', payment: '0', items: [{ vegetable_name: '', rate, weight: '1', bags }] });
    expect(bad('abc')).toThrow(); expect(bad('-5')).toThrow(); expect(bad('1.234')).toThrow(); expect(bad('1e5')).toThrow();
    expect(bad('5', '99999999')).toThrow();
  });
});
