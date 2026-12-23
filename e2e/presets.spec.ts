import { readdirSync, readFileSync } from 'node:fs';
import { expect, type Page } from '@playwright/test';
import { test } from './console-kit';

const matrix = new URL('../apps/site/matrix/', import.meta.url);
const numberOf = (values: object) => Object.keys(values).length;
const resources = (page: Page) => page.getByRole('navigation', { name: 'Resources' }).getByRole('link');

test('the first page says what is covered, and from which documents [spec: presets/facts-of-each]', async ({ page }) => {
  await page.goto('/');
  const petstore = page.getByRole('listitem').filter({ hasText: 'Petstore 3' });
  await expect(petstore).toContainText(/4 resources · \d+% of operations covered · version 1\.0\.27 · with an adapter · real API checked without an account: read, added, changed, and deleted/);

  for (const file of readdirSync(matrix)) {
    const { version, identifiers, covered, leftOut } = JSON.parse(readFileSync(new URL(file, matrix), 'utf8'));
    const [resources, share] = [numberOf(identifiers), Math.floor((100 * numberOf(covered)) / (numberOf(covered) + numberOf(leftOut)))];
    const facts = `${resources.toLocaleString('en')} ${resources === 1 ? 'resource' : 'resources'} · ${share}% of operations covered · version ${version} ·`;
    const link = page.locator(`a[href="/s/${file.replace('.json', '')}"]`);
    await expect(page.getByRole('listitem').filter({ has: link })).toContainText(facts);
  }

  await page.getByRole('link', { name: 'Documents and licences' }).click();
  const source = page.getByRole('listitem').filter({ hasText: 'Petstore 3' });
  await expect(source).toContainText('Apache-2.0');
  await expect(source.getByRole('link', { name: 'https://petstore3.swagger.io/api/v3/openapi.json' })).toBeVisible();
});

test('every API says how far its real API was verified [spec: presets/state-of-the-real-api]', async ({ page }) => {
  const entry = (name: string) => page.getByRole('main').getByRole('listitem').filter({ has: page.getByRole('link', { name }) });
  await page.goto('/');
  const states = { GitHub: 'read only', Stripe: 'not verified with an account', Cloudflare: 'allows no requests from other sites', Kubernetes: 'your own server' };
  for (const [name, state] of Object.entries(states)) await expect(entry(name)).toContainText(state);

  await page.goto('/live');
  await expect(entry('Stripe')).toContainText('not verified with an account');
  await expect(entry('GitHub')).toBeVisible();
  await expect(entry('Cloudflare')).toHaveCount(0);
  await expect(entry('Kubernetes')).toHaveCount(0);
});

test('a real API takes the key of the visitor [spec: presets/key-of-the-visitor]', async ({ page, baseURL }) => {
  const key = 'sk_test_of_the_visitor';
  const customers = [{ id: 'cus_1', object: 'customer', name: 'Ada', created: 1700000000 }];
  const carrying: string[] = [];
  page.on('request', (request) => JSON.stringify([request.url(), request.headers(), request.postData()]).includes(key) && carrying.push(new URL(request.url()).origin));
  await page.route('https://api.stripe.com/**', async (route) => {
    const request = route.request();
    const headers = { 'access-control-allow-origin': new URL(baseURL!).origin, 'access-control-allow-headers': 'authorization, content-type', 'access-control-allow-methods': '*' };
    if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    if (request.headers().authorization !== `Bearer ${key}`) return route.fulfill({ status: 401, headers, json: { error: { message: 'You did not provide an API key.' } } });
    const id = new URL(request.url()).pathname.split('/')[3];
    const given = Object.fromEntries(new URLSearchParams(request.postData() ?? ''));
    const index = customers.findIndex((customer) => customer.id === id);
    if (request.method() === 'DELETE') return route.fulfill({ headers, json: { ...customers.splice(index, 1)[0], deleted: true } });
    if (request.method() === 'POST' && id) return route.fulfill({ headers, json: Object.assign(customers[index], given) });
    if (request.method() === 'POST') {
      const added = { id: `cus_${customers.length + 1}`, object: 'customer', name: '', created: 1700000001, ...given };
      customers.unshift(added);
      return route.fulfill({ headers, json: added });
    }
    return route.fulfill({ headers, json: id ? customers[index] : { object: 'list', data: customers, has_more: false } });
  });
  const row = (text: string) => page.getByRole('row').filter({ hasText: text });
  const form = page.getByRole('dialog');
  const choose = async (text: string, item: string) => {
    await row(text).getByRole('button', { name: 'Actions for' }).click();
    await page.getByRole('menuitem', { name: item }).click();
  };

  await page.goto('/live/s/stripe/r/v1/customers');
  await expect(page.getByRole('complementary', { name: 'Data source' })).toContainText('Real API · not verified');
  await page.getByRole('alert').getByRole('button', { name: 'Server and credentials' }).click();
  await page.getByLabel('Access token').fill(key);
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(row('Ada')).toBeVisible();

  await page.getByRole('button', { name: 'New' }).click();
  await form.getByRole('textbox', { name: 'name', exact: true }).fill('Grace');
  await form.getByRole('button', { name: 'Create' }).click();
  await choose('Grace', 'Edit');
  await form.getByRole('textbox', { name: 'name', exact: true }).fill('Hopper');
  await form.getByRole('button', { name: 'Save changes' }).click();
  await choose('Hopper', 'Delete');
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(row('Hopper')).toHaveCount(0);
  await expect(row('Ada')).toBeVisible();
  expect(new Set(carrying)).toEqual(new Set(['https://api.stripe.com']));
});

test('the code and the configuration of an admin open the same admin elsewhere [spec: handover/runs-elsewhere]', async ({ page, kit }) => {
  await page.goto('/live/s/bookstore');
  await expect(resources(page)).not.toHaveCount(0);
  const shown = await resources(page).allTextContents();
  await page.getByRole('button', { name: 'Use in your project' }).click();
  const code = (await page.getByRole('region', { name: 'index.html' }).textContent())!;
  await page.getByRole('tab', { name: 'Console' }).click();
  const configuration = (await page.getByRole('region', { name: 'console.yaml' }).textContent())!;

  await page.route('https://cdn.jsdelivr.net/npm/openapi-rest-admin@*/dist/assets/openapi-rest-admin.js', async (route) => route.fulfill({ response: await page.request.get('/openapi-rest-admin.js') }));
  const [embedded, running] = await Promise.all([kit.page(code), kit.open(configuration)]);
  for (const address of [embedded.address, `${running.address}/s/bookstore`]) {
    await page.goto(address);
    await expect(resources(page)).toHaveText(shown);
    await resources(page).filter({ hasText: 'Books' }).click();
    await expect(page.getByRole('cell', { name: 'Invisible Cities' })).toBeVisible();
  }
});

test('what the site does not have is missing, and its pages are not [spec: presets/missing-is-said]', async ({ page, request }) => {
  const statusOf = async (address: string) => (await request.get(address)).status();
  const [pages, missing] = [
    ['/', '/s/bookstore/r/books', '/live', '/live/', '/live/s/bookstore', '/try', '/own', '/own/r/books', '/sources', '/auth/callback'],
    ['/assets/index-gone.js', '/apis/gone/openapi.json', '/gone.js', '/gone'],
  ];

  expect(await Promise.all(pages.map(statusOf))).toEqual(pages.map(() => 200));
  expect(await Promise.all(missing.map(statusOf))).toEqual(missing.map(() => 404));
  await page.goto('/gone');
  await expect(page.getByText('Nothing is at this address')).toBeVisible();
});

test('a page whose script is gone loads itself again, once [spec: presets/loads-itself-again]', async ({ page }) => {
  const script = '**/assets/index-*.js';
  let asked = 0;
  await page.route(script, (route) => ((asked += 1) === 1 ? route.fulfill({ status: 404, body: '' }) : route.fallback()));
  await page.goto('/');
  await expect(page.getByRole('link', { name: /^Stripe/ })).toBeVisible();
  expect(asked).toBe(2);

  await page.evaluate(() => sessionStorage.clear());
  await page.unroute(script);
  await page.route(script, (route) => ((asked += 1), route.fulfill({ status: 404, body: '' })));
  await page.clock.install();
  await page.goto('/live');
  const loadedAgain = page.waitForEvent('load');
  await page.clock.fastForward(60_000);
  await loadedAgain;
  await page.clock.fastForward(60_000);
  expect(await page.evaluate(async () => (await fetch('/version.txt')).status)).toBe(200);
  expect(asked).toBe(4);
});
