import { expect, type Page } from '@playwright/test';
import { keyIn, test } from './console-kit';

const resources = (page: Page) => page.getByRole('navigation', { name: 'Resources' });
const cell = (page: Page, name: string) => page.getByRole('cell', { name, exact: true });
const text = (page: Page, name: string) => page.getByRole('region', { name });

async function read(page: Page, address: string) {
  await page.goto('/try');
  await page.getByLabel('Address of the document').fill(address);
  await page.getByRole('button', { name: 'Read the document' }).click();
}

test('an address becomes an admin that a link opens for someone else [spec: trial/from-an-address] [spec: trial/shared-by-a-link]', async ({ page, kit, browser, baseURL }) => {
  const secret = 'secret-of-the-first-visitor';
  const { address, received, carrying } = await kit.service({ collection: 'orders', records: ['First order'], scheme: keyIn('X-Key') });
  await read(page, `${address}/openapi.json`);
  await page.getByLabel('From the API itself').check();
  await page.getByLabel('Address of the API').fill(address);
  await page.getByRole('button', { name: 'Open the admin' }).click();
  await resources(page).getByRole('link', { name: 'Orders' }).click();
  await page.getByRole('banner').getByRole('button', { name: 'Server and credentials' }).click();
  await page.getByLabel('X-Key', { exact: true }).fill(secret);
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await expect(cell(page, 'First order')).toBeVisible();
  expect(carrying(secret).length).toBeGreaterThan(0);

  await page.getByRole('button', { name: 'Share' }).click();
  const link = (await text(page, 'Link').textContent())!;

  received.length = 0;
  const other = await browser.newPage({ baseURL });
  await other.goto(link);
  await expect(other.getByRole('definition').filter({ hasText: `${address}/openapi.json` })).toBeVisible();
  await expect(other.getByText(`Everything you send, credentials included, goes to ${address}`)).toBeVisible();
  expect(received).toEqual([]);
  await other.getByRole('button', { name: 'Open the admin' }).click();
  await expect(other.getByRole('heading', { name: 'Orders' })).toBeVisible();
  await expect(other.getByRole('alert')).toContainText('401');
  expect(carrying(secret)).toEqual([]);
  await other.close();
});

test('a document that other sites may not read is uploaded [spec: trial/refused-document-is-uploaded]', async ({ page, kit }) => {
  const { address } = await kit.service({ collection: 'parts', records: ['Bolt'], allowsOtherSites: false });
  await read(page, `${address}/openapi.json`);
  await expect(page.getByRole('alert')).toContainText('upload the file here');

  const document = await (await fetch(`${address}/openapi.json`)).text();
  await page.getByLabel('Choose a file').setInputFiles({ name: 'openapi.json', mimeType: 'application/json', buffer: Buffer.from(document) });
  await page.getByRole('button', { name: 'Read the document' }).click();
  await page.getByRole('button', { name: 'Open the admin' }).click();
  await resources(page).getByRole('link', { name: 'Parts' }).click();
  await expect(page.getByRole('row')).not.toHaveCount(1);
  await expect(page.getByRole('complementary', { name: 'Data source' })).toContainText('Simulated data');
});

test('a preset connects to a server of the visitor [spec: trial/own-server-of-a-preset]', async ({ page, baseURL }) => {
  const server = 'https://cluster.example.com:6443';
  await page.route(`${server}/**`, async (route) => {
    const headers = { 'access-control-allow-origin': new URL(baseURL!).origin, 'access-control-allow-headers': 'authorization' };
    if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
    const isKnown = route.request().headers().authorization === 'Bearer token-of-the-cluster';
    return route.fulfill({ status: isKnown ? 200 : 401, headers, json: isKnown ? { kind: 'NamespaceList', metadata: {}, items: [{ metadata: { name: 'kube-system' } }] } : { message: 'Unauthorized' } });
  });

  await page.goto('/s/kubernetes');
  await page.getByRole('link', { name: 'Connect your own server' }).click();
  await page.getByLabel('Address of the API').fill(server);
  await page.getByRole('button', { name: 'Open the admin' }).click();
  await expect(page.getByRole('complementary', { name: 'Data source' })).toContainText('Real API');
  await page.getByRole('searchbox', { name: 'Search resources' }).fill('/api/v1/namespaces');
  await page.getByRole('link', { name: '/api/v1/namespaces', exact: false }).first().click();
  await page.getByRole('alert').getByRole('button', { name: 'Server and credentials' }).click();
  await page.getByLabel('Access token').fill('token-of-the-cluster');
  await page.getByRole('button', { name: 'Save' }).click();
  await expect(page.getByRole('row').filter({ hasText: 'kube-system' })).toBeVisible();
});
