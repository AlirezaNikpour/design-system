import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './tests/e2e',
  snapshotPathTemplate: '{testDir}/__snapshots__/{testFileName}/{arg}{ext}',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'on-first-retry',
    screenshot: 'only-on-failure',
    // Software WebGL so the Atlas and homepage scenes render in headless CI
    launchOptions: { args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader'] },
  },
  webServer: {
    command: 'pnpm --filter @agency/reference preview --port 4173 --host 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: !process.env.CI,
    timeout: 60_000,
    env: {
      // Atlas UI tests open `/` directly. Keep local `.env` auth from locking that route.
      NODE_ENV: 'production',
      BETTER_AUTH_SECRET: '',
      BETTER_AUTH_URL: 'http://127.0.0.1:4173',
      BETTER_AUTH_EMAIL_PASSWORD: '0',
      BETTER_AUTH_ALLOW_SIGN_UP: '0',
    },
  },
});
