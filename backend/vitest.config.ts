import { defineConfig } from 'vitest/config';
export default defineConfig({
  test: {
    env: {
      DATABASE_URL: process.env.TEST_DATABASE_URL || 'postgres://srt:srtpass@localhost:5432/srt_billing_test',
      ADMIN_USERNAME: 'admin', ADMIN_PASSWORD: 'TestPass12345', JWT_SECRET: 'test-secret-test-secret-test-secret-1234',
    },
    fileParallelism: false,
    testTimeout: 20000,
  },
});
