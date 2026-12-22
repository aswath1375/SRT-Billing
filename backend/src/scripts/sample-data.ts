// Loads sample customers and the example bills from the paper bill. Run once on an empty DB: npm run db:sample
import { pool, tx } from '../db';
import { createBill } from '../services/billing';

async function main() {
  const cust = async (name: string, village: string, phone: string, opening: string) => {
    const r = await pool.query('INSERT INTO customers (name,village,phone) VALUES ($1,$2,$3) ON CONFLICT DO NOTHING RETURNING id', [name, village, phone]);
    if (!r.rowCount) return (await pool.query('SELECT id FROM customers WHERE lower(name)=lower($1) AND lower(village)=lower($2)', [name, village])).rows[0].id as number;
    await pool.query(`INSERT INTO ledger (customer_id,entry_type,entry_date,amount,note) VALUES ($1,'opening','2026-12-01',$2,'Opening balance')`, [r.rows[0].id, opening]);
    return r.rows[0].id as number;
  };
  const a = await cust('SELVAN KUTTI', 'KANEIVADI', '', '86560.00');
  const b = await cust('THANGA RASU', 'AMB (KM TEMPO)', '', '86560.00');
  const t = 'தக்காளி';
  await tx((c) => createBill(c, { bill_no: 7950, bill_date: '2026-12-03', customer_id: a, previous_balance: '86560', payment: '0', notes: '',
    items: [{ vegetable_name: t, rate: '310', weight: '0', bags: '43' }, { vegetable_name: t, rate: '350', weight: '0', bags: '23' },
            { vegetable_name: t, rate: '350', weight: '0', bags: '3' }, { vegetable_name: t, rate: '330', weight: '0', bags: '21' }] }));
  await tx((c) => createBill(c, { bill_no: 7951, bill_date: '2026-12-03', customer_id: b, previous_balance: '86560', payment: '0', notes: '',
    items: [{ vegetable_name: t, rate: '300', weight: '0', bags: '53' }, { vegetable_name: t, rate: '310', weight: '0', bags: '123' },
            { vegetable_name: t, rate: '200', weight: '0', bags: '36' }, { vegetable_name: t, rate: '150', weight: '0', bags: '1' }] }));
  console.log('Sample data loaded (bills 7950, 7951)');
  await pool.end();
}
main().catch((e) => { console.error(e); process.exit(1); });
