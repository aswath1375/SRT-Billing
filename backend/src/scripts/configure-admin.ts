import bcrypt from 'bcryptjs';
import { config } from '../config';
import { pool } from '../db';

async function configureAdmin() {
  const username = config.adminUsername.trim();
  const password = config.adminPassword;
  if (!username) throw new Error('Set ADMIN_USERNAME in backend/.env');
  if (password.length < 6) throw new Error('ADMIN_PASSWORD must be at least 6 characters');

  const passwordHash = await bcrypt.hash(password, 12);
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query(
      `INSERT INTO admins (username, password_hash) VALUES ($1, $2)
       ON CONFLICT (username) DO UPDATE SET password_hash = EXCLUDED.password_hash`,
      [username, passwordHash],
    );
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
    await pool.end();
  }

  const baseUrl = 'http://localhost:5173/api/auth';
  const loginResponse = await fetch(`${baseUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const login = await loginResponse.json().catch(() => null) as { token?: unknown; username?: unknown; error?: unknown } | null;
  if (!loginResponse.ok) {
    const detail = typeof login?.error === 'string' ? `: ${login.error}` : '';
    throw new Error(`Admin was stored, but login verification failed (HTTP ${loginResponse.status})${detail}`);
  }
  if (typeof login?.token !== 'string' || login.username !== username) {
    throw new Error('Login endpoint returned an unexpected response');
  }

  const sessionResponse = await fetch(`${baseUrl}/me`, {
    headers: { Authorization: `Bearer ${login.token}` },
  });
  if (!sessionResponse.ok) throw new Error(`Authenticated session check failed (HTTP ${sessionResponse.status})`);
  const session = await sessionResponse.json() as { username?: unknown };
  if (session.username !== username) throw new Error('Authenticated username did not match the configured admin');

  console.log(`Configured admin "${username}" with bcrypt; proxied login and /auth/me verified. Password and token were not displayed.`);
}

configureAdmin().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Admin configuration failed');
  process.exitCode = 1;
});
