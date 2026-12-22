import { pool } from '../db';
import { ensureAdmin } from '../auth';
import { initializeDatabase } from '../schema';

async function main() {
  try {
    await initializeDatabase();
    console.log('Database schema and seed data are ready');
    await ensureAdmin();
  } finally {
    await pool.end();
  }
}
main().catch((e) => { console.error(e); process.exit(1); });
