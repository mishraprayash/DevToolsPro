import { defineConfig, devices } from '@playwright/test';

/**
 * Smoke tests for a deployed environment (see .github/workflows/production-smoke.yml).
 * There is deliberately no `webServer`: the target is the live deployment, not a
 * local build. Run with:
 *
 *   PRODUCTION_URL=https://prayash-tools.vercel.app npx playwright test --config playwright.production.config.ts
 */
const baseURL = process.env.PRODUCTION_URL || 'https://prayash-tools.vercel.app';

export default defineConfig({
  testDir: './e2e',
  testMatch: /production\.spec\.ts/,
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list'], ['html', { open: 'never', outputFolder: 'playwright-report/production' }]],
  use: {
    baseURL,
    trace: 'on-first-retry',
    // Production registers /sw.js; keep caching out of the smoke run so every
    // check hits the deployment.
    serviceWorkers: 'block',
  },
  projects: [{ name: 'production', use: { ...devices['Desktop Chrome'] } }],
});
