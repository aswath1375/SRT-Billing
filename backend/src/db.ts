import { Pool, PoolClient, types } from 'pg';
import { config } from './config';

// DATE columns come back as 'YYYY-MM-DD' strings (no timezone shifting). NUMERIC stays a string (exact).
types.setTypeParser(1082, (v: string) => v);

export const pool = new Pool({
  connectionString: config.databaseUrl,
  ssl: config.databaseSsl ? { rejectUnauthorized: false } : undefined,
  max: 10,
});

export type Db = Pool | PoolClient;

/** Run fn inside a transaction. Rolls back on any error. */
export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    const out = await fn(client);
    await client.query('COMMIT');
    return out;
  } catch (e) {
    await client.query('ROLLBACK').catch(() => undefined);
    throw e;
  } finally {
    client.release();
  }
}
