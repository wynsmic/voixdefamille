import { defineConfig, devices } from '@playwright/test';

/**
 * E2E_TARGET:
 *  - local (default): starts API + web on this machine (CI does the same).
 *  - staging: runs the full suite against the deployed staging stack.
 *  - production: only `@smoke` tests (read-only, no data written).
 */
const target = (process.env.E2E_TARGET ?? 'local') as 'local' | 'staging' | 'production';

const urls = {
  local: { web: 'http://localhost:3000', api: 'http://localhost:3002' },
  staging: { web: process.env.E2E_WEB_URL ?? '', api: process.env.E2E_API_URL ?? '' },
  production: { web: process.env.E2E_WEB_URL ?? '', api: process.env.E2E_API_URL ?? '' },
}[target];

if (!urls.web || !urls.api) {
  throw new Error(`E2E_WEB_URL and E2E_API_URL are required for target "${target}"`);
}
process.env.E2E_RESOLVED_API_URL = urls.api;

export default defineConfig({
  testDir: './tests',
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: process.env.CI ? [['github'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL: urls.web,
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer:
    target === 'local'
      ? [
          {
            command: 'npm run start --workspace apps/api',
            cwd: '..',
            // Sales open with fake payments for the gift journey (never in deployed envs).
            env: { CHECKOUT_ENABLED: 'true', PAYMENT_PROVIDER: 'fake' },
            url: 'http://localhost:3002/hb/ready',
            reuseExistingServer: !process.env.CI,
            timeout: 60_000,
          },
          {
            command: 'npm run preview --workspace apps/web',
            cwd: '..',
            url: 'http://localhost:3000',
            reuseExistingServer: !process.env.CI,
            timeout: 60_000,
          },
        ]
      : undefined,
});
