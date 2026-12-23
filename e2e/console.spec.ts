import { expect, type Page } from '@playwright/test';
import { entryOf, type FakeService, keyIn, test, token } from './console-kit';

const openService = (page: Page, name: string) => page.getByRole('main').getByRole('link', { name }).click();
const openResource = (page: Page, name: string) => page.getByRole('navigation', { name: 'Resources' }).getByRole('link', { name }).click();
const cell = (page: Page, name: string) => page.getByRole('cell', { name, exact: true });

async function switchTo(page: Page, name: string) {
  await page.getByRole('combobox', { name: /Switch to another service/ }).click();
  await page.getByRole('option', { name }).click();
}

async function enterKey(page: Page, label: string, value: string) {
  await page.getByRole('banner').getByRole('button', { name: 'Server and credentials' }).click();
  await page.getByLabel(label, { exact: true }).fill(value);
  await page.getByRole('button', { name: 'Save' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
}

async function add(page: Page, name: string) {
  await page.getByRole('button', { name: 'New' }).click();
  await page.getByRole('dialog').getByLabel('name').fill(name);
  await page.getByRole('dialog').getByRole('button', { name: 'Create' }).click();
}

const authorizations = ({ received }: FakeService) => received.flatMap(({ headers }) => headers.authorization ?? []);

test('a person moves between the admins of three services [spec: services/switched-between]', async ({ page, kit }) => {
  const [orders, parts, people] = await Promise.all([
    kit.service({ collection: 'orders', records: ['First order'] }),
    kit.service({ collection: 'parts', records: ['Bolt'] }),
    kit.service({ collection: 'people', records: ['Ada'] }),
  ]);
  const { address } = await kit.open({ title: 'Acme', services: [entryOf('orders', 'Sales', orders.address), entryOf('stock', 'Stock', parts.address), entryOf('staff', 'Staff', people.address)] });

  await page.goto(address);
  await openService(page, 'Sales');
  await openResource(page, 'Orders');
  await expect(cell(page, 'First order')).toBeVisible();

  await switchTo(page, 'Stock');
  await expect(page.getByRole('combobox', { name: 'Stock. Switch to another service' })).toBeFocused();
  await openResource(page, 'Parts');
  await add(page, 'Nut');
  await expect(page.getByText('Nut').first()).toBeVisible();

  await switchTo(page, 'Staff');
  await openResource(page, 'People');
  await expect(cell(page, 'Ada')).toBeVisible();
  expect(page.url()).toBe(`${address}/s/staff/r/people`);

  await page.goto(`${address}/s/stock/r/parts`);
  await expect(cell(page, 'Nut')).toBeVisible();
  await page.getByRole('link', { name: 'All services' }).click();
  await expect(page.getByRole('main').getByRole('listitem')).toHaveCount(3);
});

test('a service that cannot be opened leaves the others alone [spec: services/failure-stays-with-its-service]', async ({ page, kit }) => {
  const working = await kit.service({ collection: 'orders', records: ['First order'] });
  const stopped = await kit.service({ collection: 'bills', records: [] });
  await stopped.stop();
  const { address } = await kit.open({ services: [entryOf('billing', 'Billing', stopped.address), entryOf('missing', 'Missing', working.address, { openapiDocUrl: `${working.address}/2/none.json` }), entryOf('orders', 'Orders', working.address)] });

  await page.goto(address);
  await openService(page, 'Billing');
  await expect(page.getByRole('alert')).toContainText(`This page got no answer from ${stopped.address}/openapi.json`);

  await switchTo(page, 'Missing');
  await expect(page.getByRole('alert')).toContainText('The API document could not be opened');

  await switchTo(page, 'Orders');
  await openResource(page, 'Orders');
  await expect(cell(page, 'First order')).toBeVisible();
});

test('a service is added by configuration alone [spec: services/added-by-configuration]', async ({ page, kit }) => {
  const [orders, parts] = await Promise.all([kit.service({ collection: 'orders', records: ['First order'] }), kit.service({ collection: 'parts', records: ['Bolt'] })]);
  const first = entryOf('orders', 'Orders', orders.address);
  const running = await kit.open({ services: [first] });
  await page.goto(running.address);
  await openResource(page, 'Orders');
  await expect(cell(page, 'First order')).toBeVisible();

  await running.restart({ services: [first, entryOf('stock', 'Stock', parts.address)] });

  await page.goto(running.address);
  await openService(page, 'Stock');
  await openResource(page, 'Parts');
  await expect(cell(page, 'Bolt')).toBeVisible();
});

test('a service that refuses requests from other pages is managed through the console [spec: forwarding/service-that-refuses-other-pages]', async ({ page, kit }) => {
  const parts = await kit.service({ collection: 'parts', records: ['Bolt'], scheme: keyIn('X-Stock-Key'), allowsOtherSites: false });
  const direct = entryOf('direct', 'Direct', parts.address);
  const { address, output } = await kit.open({ services: [direct, entryOf('stock', 'Stock', parts.address, { forwarded: true })] });

  await page.goto(`${address}/s/direct`);
  await expect(page.getByRole('alert')).toContainText('the API does not let a browser send this request from another site');

  await switchTo(page, 'Stock');
  await openResource(page, 'Parts');
  await enterKey(page, 'X-Stock-Key', 'stock-secret');
  await expect(cell(page, 'Bolt')).toBeVisible();
  await add(page, 'Nut');
  await expect(page.getByText('Nut').first()).toBeVisible();

  expect(parts.received.find(({ method }) => method === 'POST')!.headers['x-stock-key']).toBe('stock-secret');
  expect(output()).not.toContain('stock-secret');
  expect(output()).not.toContain('/parts');
});

test('credentials stay with the service they were entered for [spec: credentials/kept-to-the-service-they-were-entered-for]', async ({ page, kit }) => {
  const scheme = keyIn('X-Key');
  const [orders, parts, people] = await Promise.all([
    kit.service({ collection: 'orders', records: ['First order'], scheme }),
    kit.service({ collection: 'parts', records: ['Bolt'], scheme }),
    kit.service({ collection: 'people', records: ['Ada'], scheme }),
  ]);
  const { address } = await kit.open({
    services: [entryOf('orders', 'Orders', orders.address), entryOf('stock', 'Stock', parts.address), entryOf('staff', 'Staff', people.address, { forwarded: true })],
  });
  await page.goto(`${address}/s/orders/r/orders`);
  await enterKey(page, 'X-Key', 'orders-secret');
  await expect(cell(page, 'First order')).toBeVisible();

  for (const [name, resource] of [['Stock', 'Parts'], ['Staff', 'People']]) {
    await switchTo(page, name);
    await openResource(page, resource);
    await expect(page.getByRole('alert')).toContainText('401');
  }
  await enterKey(page, 'X-Key', 'staff-secret');
  await expect(cell(page, 'Ada')).toBeVisible();

  await switchTo(page, 'Orders');
  await openResource(page, 'Orders');
  await expect(cell(page, 'First order')).toBeVisible();
  expect(orders.carrying('orders-secret').length).toBeGreaterThan(1);
  expect([...parts.carrying('orders-secret'), ...people.carrying('orders-secret')]).toEqual([]);
  expect([...orders.carrying('staff-secret'), ...parts.carrying('staff-secret')]).toEqual([]);
});

test('the shared sign-in reaches only the services that declare it [spec: credentials/shared-sign-in-only-for-declared-services]', async ({ page, kit }) => {
  const [orders, parts, people, provider] = await Promise.all([
    kit.service({ collection: 'orders', records: ['First order'], scheme: token }),
    kit.service({ collection: 'parts', records: ['Bolt'], scheme: token, allowsOtherSites: false }),
    kit.service({ collection: 'people', records: ['Ada'], scheme: token }),
    kit.provider(),
  ]);
  const { address, output } = await kit.open({
    oidc: { issuer: provider.address, clientId: 'console' },
    services: [
      entryOf('orders', 'Orders', orders.address, { auth: 'oidc' }),
      entryOf('stock', 'Stock', parts.address, { auth: 'oidc', forwarded: true }),
      entryOf('staff', 'Staff', people.address),
    ],
  });
  await page.goto(`${address}/s/orders/r/orders`);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(cell(page, 'First order')).toBeVisible();
  expect(page.url()).toBe(`${address}/s/orders/r/orders`);

  await switchTo(page, 'Stock');
  await openResource(page, 'Parts');
  await expect(cell(page, 'Bolt')).toBeVisible();
  await switchTo(page, 'Staff');
  await openResource(page, 'People');
  await expect(page.getByRole('alert')).toContainText('401');

  const [accessToken] = provider.issued;
  expect(authorizations(orders)).toContain(`Bearer ${accessToken}`);
  expect(authorizations(parts)).toContain(`Bearer ${accessToken}`);
  expect(people.carrying(accessToken)).toEqual([]);
  expect(authorizations(people)).toEqual([]);
  expect(orders.received.filter(({ url }) => url === '/openapi.json').flatMap(({ headers }) => headers.authorization ?? [])).toEqual([]);
  const stored = await page.evaluate(() => JSON.stringify([{ ...localStorage }, { ...sessionStorage }, document.cookie, location.href]));
  for (const place of [stored, output()]) expect(place).not.toContain(accessToken);
});

for (const { way, refreshes, grant } of [
  { way: 'a refresh token', refreshes: true, grant: 'refresh_token' },
  { way: 'the provider in a hidden frame', refreshes: false, grant: 'authorization_code' },
]) {
  test(`a session outlives its first token through ${way} [spec: credentials/session-outlives-its-first-token]`, async ({ page, kit }) => {
    const lifetime = 3;
    const [orders, provider] = await Promise.all([kit.service({ collection: 'orders', records: ['First order'], scheme: token }), kit.provider({ lifetime, refreshes })]);
    const { address } = await kit.open({ oidc: { issuer: provider.address, clientId: 'console' }, services: [entryOf('orders', 'Orders', orders.address, { auth: 'oidc' })] });
    await page.goto(`${address}/s/orders/r/orders`);
    await page.getByRole('button', { name: 'Sign in' }).click();
    await expect(cell(page, 'First order')).toBeVisible();
    const firstEnds = Date.now() + lifetime * 1000;

    await page.evaluate(() => Object.assign(window, { wasNotLeft: true }));
    await expect.poll(() => Date.now() > firstEnds && provider.renewals.length > 1).toBe(true);
    const listed = orders.received.length;
    await page.getByRole('button', { name: 'Refresh' }).click();

    await expect.poll(() => orders.received.length).toBeGreaterThan(listed);
    const later = provider.issued.slice(1).map((accessToken) => `Bearer ${accessToken}`);
    expect(later).toContain(orders.received.at(-1)!.headers.authorization);
    expect(await page.evaluate(() => 'wasNotLeft' in window)).toBe(true);
    expect(provider.renewals[0]).toBe(grant);
    await expect(cell(page, 'First order')).toBeVisible();
    await expect(page.getByRole('button', { name: 'Ada Lovelace' })).toBeVisible();
  });
}
