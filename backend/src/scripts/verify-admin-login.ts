import { config } from '../config';
import { readHidden } from './password-prompt';

async function main() {
  const username = process.argv[2]?.trim();
  if (!username) throw new Error('Usage: npm run admin:verify-login -- <username>');

  const password = await readHidden('Password: ');
  const baseUrl = 'http://localhost:5173/api/auth';
  const loginResponse = await fetch(`${baseUrl}/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ username, password }),
  });
  const loginBody = await loginResponse.json().catch(() => null) as { token?: unknown; username?: unknown; error?: unknown } | null;
  if (!loginResponse.ok) {
    const detail = typeof loginBody?.error === 'string' ? `: ${loginBody.error}` : '';
    throw new Error(`Login verification failed (HTTP ${loginResponse.status})${detail}`);
  }
  if (typeof loginBody?.token !== 'string' || typeof loginBody.username !== 'string') {
    throw new Error('Login endpoint returned an unexpected response');
  }

  const meResponse = await fetch(`${baseUrl}/me`, {
    headers: { Authorization: `Bearer ${loginBody.token}` },
  });
  if (!meResponse.ok) throw new Error(`Authenticated session check failed (HTTP ${meResponse.status})`);
  const me = await meResponse.json() as { username?: unknown };
  if (me.username !== username || loginBody.username !== username) {
    throw new Error('Authenticated username did not match the requested account');
  }

  console.log(`Login verified for "${username}"; /auth/me succeeded. Password and token were not displayed.`);
}

main().catch((error: unknown) => {
  console.error(error instanceof Error ? error.message : 'Login verification failed');
  process.exitCode = 1;
});
