import fs from 'fs';
import path from 'path';
import { TextDecoder } from 'util';
import { pool } from './db';

const schemaDir = path.resolve(__dirname, '../../database');

export async function initializeDatabase() {
  for (const file of ['schema.sql', 'seed.sql']) {
    const contents = fs.readFileSync(path.join(schemaDir, file));
    const sql = new TextDecoder('utf-8', { fatal: true }).decode(contents);
    await pool.query(sql);
  }
}
