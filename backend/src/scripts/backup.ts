import fs from 'fs';
import { dumpAll } from '../routes/admin';
import { pool } from '../db';

(async () => {
  const file = `srt-backup-${new Date().toISOString().slice(0, 10)}.json`;
  fs.writeFileSync(file, JSON.stringify(await dumpAll(), null, 1));
  console.log('Backup written to', file);
  await pool.end();
})();
