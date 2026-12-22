import { createApp } from './app';
import { config } from './config';
import { ensureAdmin } from './auth';
import { initializeDatabase } from './schema';

async function main() {
  await initializeDatabase();
  await ensureAdmin();
  createApp().listen(config.port, () => console.log(`SRT Billing API running on http://localhost:${config.port}`));
}
main().catch((e) => { console.error(e); process.exit(1); });
