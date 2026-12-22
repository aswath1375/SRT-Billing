import { pool } from '../db';
import bcrypt from 'bcryptjs';
import { readHidden } from './password-prompt';

async function main() {
  const username = process.argv[2]?.trim();
  if (!username) throw new Error('Usage: npm run admin:reset-password -- <username>');

  try {
    const account = await pool.query('SELECT id FROM admins WHERE username=$1', [username]);
    if (!account.rowCount) throw new Error(`Admin account "${username}" does not exist`);

    const password = await readHidden('New password (minimum 8 characters): ');
    if (password.length < 8) throw new Error('Password must be at least 8 characters');
    const confirmation = await readHidden('Confirm new password: ');
    if (password !== confirmation) throw new Error('Passwords do not match');

    const hash = await bcrypt.hash(password, 12);
    await pool.query('UPDATE admins SET password_hash=$1 WHERE id=$2', [hash, account.rows[0].id]);
    console.log(`Password reset for admin "${username}".`);
  } finally {
    await pool.end();
  }
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Password reset failed');
  process.exitCode = 1;
});
