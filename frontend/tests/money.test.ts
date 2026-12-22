import { describe, expect, it } from 'vitest';
import { calcBill, cleanDecimal, fmtINR, fmtNum, fmtQty, parseScaled } from '../src/lib/money';

const T = 'தக்காளி';
describe('browser bill calculation', () => {
  it('calculates amount from rupees per kilogram and kilograms, not bags', () => {
    const c = calcBill([
      { rate: '10', name: T, weight: '1', bags: '' },
      { rate: '10', name: T, weight: '10', bags: '1' },
      { rate: '10', name: T, weight: '100', bags: '2' },
      { rate: '10', name: T, weight: '1000', bags: '3' },
      { rate: '50', name: T, weight: '1000', bags: '0' },
      { rate: '', name: '', weight: '', bags: '' }], '0', '0');
    expect(c.rows.map((r) => fmtNum(r.amount))).toEqual(['10.00', '100.00', '1,000.00', '10,000.00', '50,000.00', '0.00']);
    expect(fmtNum(c.billTotal)).toBe('61,110.00');
    expect(c.errors).toEqual([]);
  });
  it('calculates multiple rows independently and rounds decimal weights half-up', () => {
    const c = calcBill([
      { rate: '12.34', name: 'Tomato', weight: '1.25', bags: '' },
      { rate: '10', name: 'Onion', weight: '10', bags: '1' }], '0', '0');
    expect(c.rows.map((r) => fmtNum(r.amount))).toEqual(['15.43', '100.00']);
    expect(fmtNum(c.billTotal)).toBe('115.43');
  });
  it('updates with payment and flags invalid values without breaking totals', () => {
    const c = calcBill([{ rate: '100', name: '', weight: '2', bags: '' }, { rate: 'x', name: '', weight: '1', bags: '1' }], '50', '20');
    expect(fmtNum(c.balance)).toBe('230.00');
    expect(c.errors.length).toBe(1);
    expect(calcBill([{ rate: '10', name: '', weight: '', bags: '1' }], '0', '0').errors).toContain('Row 1: Enter both rate and weight');
  });
  it('is decimal safe', () => {
    expect(fmtNum(calcBill([{ rate: '0.20', name: '', weight: '1', bags: '' }], '0.1', '0').balance)).toBe('0.30');
    expect(parseScaled('1.234', 2)).toBeNull();
    expect(parseScaled('-5', 2)).toBeNull();
    expect(parseScaled('-5', 2, true)).toBe(-500n);
    expect(cleanDecimal('12.3456abc', 2)).toBe('12.34');
    expect(fmtNum(12345678n * 100n + 50n)).toBe('1,23,45,678.50');
  });
});
