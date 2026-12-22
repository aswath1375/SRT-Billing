import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../.env') });

const isProd = process.env.NODE_ENV === 'production';
const secret = process.env.JWT_SECRET || '';
if (isProd && secret.length < 32) {
  throw new Error('JWT_SECRET must be set to a random string of at least 32 characters in production');
}

const databaseUrl = process.env.DATABASE_URL?.trim();
if (!databaseUrl) {
  throw new Error('DATABASE_URL must be set in backend/.env');
}

export const config = {
  isProd,
  port: Number(process.env.PORT || 4000),
  databaseUrl,
  databaseSsl: process.env.DATABASE_SSL === '1',
  jwtSecret: secret || 'dev-only-secret-not-for-production-use-0123456789',
  adminUsername: process.env.ADMIN_USERNAME || 'admin',
  adminPassword: process.env.ADMIN_PASSWORD || '',
  corsOrigins: (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((s) => s.trim()).filter(Boolean),
  startBillNo: Number(process.env.START_BILL_NO || 1),
  frontendDist: process.env.FRONTEND_DIST || '../frontend/dist',
};
