import { readFileSync } from 'node:fs';
import { expect, type Page, test } from '@playwright/test';
import { shop, useShop } from './shop-api';

const bundle = new URL('../packages/openapi-rest-admin/dist/assets/openapi-rest-admin.js', import.meta.url);
const host = `<!DOCTYPE html>
<html style="font-size: 10px">
  <head>
    <title>Host page</title>
    <style>
      body { margin: 20px; font: italic 22px/2 serif; color: rgb(120, 0, 0); letter-spacing: 3px; }
      * { box-sizing: content-box; }
      h1, button, input, a, table, div { background: rgb(255, 255, 0); text-transform: uppercase; }
      .flex { display: inline; }
    </style>
  </head>
  <body>
    <h1 class="flex">Host</h1><button>Host button</button><input value="x" /><a href="#a">Link</a>
    <table><tr><td class="hidden p-4">Cell</td></tr></table>
    <div id="admin"></div>
    <script src="/openapi-rest-admin.js"></script>
  </body>
</html>`;

const hostStyles = (page: Page) =>
  page.evaluate(() =>
    [document.documentElement, ...Array.from(document.querySelectorAll('body, body > :not(#admin, script), td'))].map((element) => {
      const computed = getComputedStyle(element);
      return Array.from(computed).filter((name) => !/^(block-size|height|perspective-origin|transform-origin)$/.test(name)).map((name) => `${name}: ${computed.getPropertyValue(name)}`);
    }),
  );

test('a script tag mounts the admin and leaves the page around it alone [spec: embedding/page-left-alone]', async ({ page }) => {
  await useShop(page);
  await page.route('**/host.html', (route) => route.fulfill({ contentType: 'text/html', body: host }));
  await page.route('**/openapi-rest-admin.js', (route) => route.fulfill({ contentType: 'text/javascript', body: readFileSync(bundle, 'utf8') }));
  await page.goto('/host.html');
  const before = await hostStyles(page);

  await page.evaluate((openapiDocUrl) => {
    const target = window as unknown as { OpenAPIRestAdmin: { createAdminInterface: (selector: string, config: object) => { unmount: () => void } }; admin: { unmount: () => void } };
    target.admin = target.OpenAPIRestAdmin.createAdminInterface('#admin', { openapiDocUrl, basename: '/host.html' });
  }, `${shop}/openapi.json`);
  await page.getByRole('navigation', { name: 'Resources' }).getByRole('link', { name: 'Orders' }).click();
  await expect(page.getByRole('cell', { name: 'ORD-001' })).toBeVisible();

  expect(await hostStyles(page)).toEqual(before);
  await expect(page).toHaveTitle('Host page');
  const heading = page.getByRole('heading', { name: 'Orders' });
  await expect(heading).toHaveCSS('font-size', '20px');
  await expect(heading).toHaveCSS('font-style', 'normal');
  await expect(heading).toHaveCSS('text-transform', 'none');
  await expect(heading).toHaveCSS('letter-spacing', '-0.5px');

  await page.getByRole('button', { name: 'New', exact: true }).click();
  await expect(page.getByRole('dialog')).toHaveCSS('position', 'fixed');
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  expect(await hostStyles(page)).toEqual(before);

  await page.evaluate(() => (window as unknown as { admin: { unmount: () => void } }).admin.unmount());
  await expect(page.locator('#admin')).toBeEmpty();
  expect(await hostStyles(page)).toEqual(before);
});
