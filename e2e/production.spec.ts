import { test, expect, type Page } from '@playwright/test';
import { tools, categories, categorySlug } from '@/tools/registry';
import pkg from '../package.json';

/**
 * Post-deployment smoke checks. These run against whatever PRODUCTION_URL points
 * at (see playwright.production.config.ts), after Vercel reports a successful
 * Production deployment.
 */

const VERSION = `v${pkg.version}`;

function collectConsoleErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

test.describe('production deployment', () => {
  test('homepage renders the version from the deployed commit', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('h1').first()).toBeVisible();
    // The footer version is injected from package.json at build time, so this
    // fails if the live build does not match the commit that triggered the check.
    await expect(page.locator('footer')).toContainText(VERSION);
  });

  test('security headers are enforced', async ({ request }) => {
    const res = await request.get('/');
    expect(res.status()).toBe(200);

    const headers = res.headers();
    expect(headers['content-security-policy']).toContain("script-src 'self'");
    expect(headers['content-security-policy']).toContain("frame-ancestors 'none'");
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['referrer-policy']).toBe('no-referrer');

    // The HTML sandbox has an opaque origin, so its font requests need an explicit grant.
    const vendor = await request.get('/vendor/bootstrap.min.css');
    expect(vendor.status()).toBe(200);
    expect(vendor.headers()['access-control-allow-origin']).toBe('*');
  });

  test('service worker and manifest are deployable', async ({ request }) => {
    const sw = await request.get('/sw.js');
    expect(sw.status()).toBe(200);
    expect(sw.headers()['cache-control']).toContain('no-cache');
    expect(sw.headers()['service-worker-allowed']).toBe('/');

    const manifest = await request.get('/manifest.json');
    expect(manifest.status()).toBe(200);
    expect((await manifest.json()).name).toBe('DevTools Pro');

    const precache = await request.get('/sw-precache.js');
    expect(precache.status()).toBe(200);
  });

  test('every tool route responds 200', async ({ request }) => {
    test.setTimeout(120_000);
    const failures: string[] = [];
    for (const tool of tools) {
      const res = await request.get(`/tools/${tool.id}`);
      if (res.status() !== 200) failures.push(`${tool.id}: ${res.status()}`);
    }
    expect(failures).toEqual([]);
  });

  test('every category route responds 200', async ({ request }) => {
    const failures: string[] = [];
    for (const category of categories) {
      const res = await request.get(`/tools/categories/${categorySlug(category)}`);
      if (res.status() !== 200) failures.push(`${category}: ${res.status()}`);
    }
    expect(failures).toEqual([]);
  });

  test('a hydrated tool page has no console or page errors', async ({ page }) => {
    const errors = collectConsoleErrors(page);
    await page.goto('/tools/json');
    await expect(page.locator('h1').first()).toBeVisible();
    await expect(page.getByPlaceholder('Search keys or values...')).toBeVisible();
    expect(errors).toEqual([]);
  });
});
