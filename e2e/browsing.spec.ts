import { expect, type Page, test } from '@playwright/test';
import { shop, shopDocument, useShop } from './shop-api';

const cell = (page: Page, name: string) => page.getByRole('cell', { name, exact: true });

test('the place in a list survives a reload and the way back [spec: browsing/place-kept-in-the-address]', async ({ page }) => {
  await useShop(page);
  await page.goto('/r/orders');
  await page.getByRole('button', { name: 'Filter', exact: true }).click();
  await page.getByRole('dialog').getByLabel('status').selectOption('open');
  await page.getByRole('button', { name: 'Apply filters' }).click();
  await page.getByRole('columnheader', { name: 'reference' }).getByRole('button').click();
  await page.getByRole('button', { name: 'Next' }).click();
  await expect(cell(page, 'ORD-017')).toBeVisible();
  await expect(page.getByText('11–15 of 15')).toBeVisible();
  await expect(page).toHaveURL(/\/r\/orders\?filter\.status=open&sort=reference&page=2$/);

  await page.reload();
  await expect(cell(page, 'ORD-017')).toBeVisible();
  await expect(page.getByText('status: open')).toBeVisible();

  await page.getByRole('link', { name: '17', exact: true }).click();
  await expect(page.getByRole('heading', { name: '17', exact: true })).toBeVisible();
  await page.goBack();
  await expect(cell(page, 'ORD-017')).toBeVisible();
  await expect(page.getByText('11–15 of 15')).toBeVisible();
});

test('a record shows what it holds and what belongs to it [spec: browsing/record-in-full]', async ({ page }) => {
  await useShop(page);
  await page.goto('/r/orders/2');
  await expect(page.getByText('2 Harbour Road')).toBeVisible();
  await expect(page.getByRole('row').filter({ hasText: 'Desk' })).toContainText('2');

  await page.goto('/r/customers/1');
  await expect(page.getByRole('heading', { name: 'Ada Lovelace' })).toBeVisible();
  await expect(cell(page, 'ORD-002')).toBeVisible();
  await page.getByRole('link', { name: 'Open Orders' }).click();
  await expect(page).toHaveURL(/\/r\/customers\/1\/orders$/);
  await expect(cell(page, 'ORD-001')).toBeVisible();
});

test('records that can only be read offer no change [spec: browsing/read-only-offers-no-change]', async ({ page }) => {
  await useShop(page);
  for (const [path, shown] of [['/r/customers', 'Ada Lovelace'], ['/r/customers/1', 'ada@example.com'], ['/r/countries', 'Norway']]) {
    await page.goto(path);
    await expect(page.getByText(shown).first()).toBeVisible();
    await expect(page.getByRole('button', { name: /new|edit|delete|actions/i })).toHaveCount(0);
  }
  await expect(page.getByRole('button', { name: 'Sign in' })).toHaveCount(0);
});

test('a resource opens once the values of its address are given [spec: browsing/values-no-list-gives]', async ({ page }) => {
  await useShop(page);
  await page.goto('/');
  await page.getByRole('navigation', { name: 'Resources' }).getByRole('link', { name: 'Issues' }).click();
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByText('Enter owner.')).toBeVisible();
  await page.getByLabel('owner').fill('ada');
  await page.getByLabel('repo').fill('engine');
  await page.getByRole('button', { name: 'Open' }).click();

  await expect(page).toHaveURL(/\/r\/repos\/ada\/engine\/issues$/);
  await expect(cell(page, 'First issue of ada/engine')).toBeVisible();
});

test('any resource of a very large document is found by search [spec: browsing/found-in-a-large-document]', async ({ page }) => {
  await useShop(page);
  const { '/customers': list, '/customers/{id}': read } = shopDocument.paths;
  const paths = Object.fromEntries(
    Array.from({ length: 800 }, (_, index) => [
      [`/zones_${index}`, { get: { ...list.get, tags: [`Area ${index % 400}`] } }],
      [`/zones_${index}/{id}`, read],
      [`/zones_${index}/{id}/firewall_rules_${index}`, { get: { ...list.get, tags: [`Area ${index % 400}`] } }],
    ]).flat(),
  );
  await page.route(`${shop}/openapi.json`, (route) =>
    route.fulfill({ headers: { 'access-control-allow-origin': '*' }, json: { ...shopDocument, paths: { ...shopDocument.paths, ...paths } } }),
  );
  await page.goto('/');
  const navigation = page.getByRole('navigation', { name: 'Resources' });
  await navigation.getByRole('searchbox').fill('rules 742');
  await expect(navigation.getByRole('status')).toHaveText('1 resource');
  await navigation.getByRole('link').click();
  await page.getByLabel('id').fill('1');
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page).toHaveURL(/\/r\/zones_742\/1\/firewall_rules_742$/);
  await expect(cell(page, 'Ada Lovelace')).toBeVisible();

  await navigation.getByRole('searchbox').fill('zones_799');
  await navigation.getByRole('link', { name: /^Zones 799/ }).click();
  await expect(page.getByRole('heading', { name: 'Zones 799' })).toBeVisible();
});

test('records without a list are opened by their identifier [spec: browsing/record-without-a-list]', async ({ page }) => {
  await page.goto('/s/petstore3');
  await page.getByRole('navigation', { name: 'Resources' }).getByRole('link', { name: 'Users', exact: true }).click();
  await page.getByLabel('username').fill('theUser');
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page).toHaveURL(/\/r\/user\/theUser$/);
  await expect(page.getByText('john@email.com')).toBeVisible();

  await page.getByRole('main').getByRole('link', { name: 'Users', exact: true }).click();
  const before = page.getByRole('region', { name: 'Opened before' });
  await expect(before.getByRole('link')).toHaveText(['theUser']);
  await page.reload();
  await expect(page.getByLabel('username')).toBeVisible();
  await expect(before).toHaveCount(0);
});

test('what belongs to a record is found among hundreds [spec: browsing/many-related-resources]', async ({ page }) => {
  await page.goto('/s/cloudflare/r/accounts');
  await page.getByRole('row').nth(1).getByRole('link').first().click();
  const related = page.getByRole('region', { name: 'Related' });
  await expect(related.getByRole('status')).toHaveText(/^\d{3} related resources$/);
  await expect(related.getByRole('link')).toHaveCount(0);

  await related.getByRole('searchbox').fill('members');
  await related.getByRole('link', { name: /accounts\/\{account_id\}\/members$/ }).click();
  await expect(page).toHaveURL(/\/r\/accounts\/[^/{]+\/members$/);
  await expect(page.getByRole('row').nth(1)).toBeVisible();
});
