import { expect, type Page, test } from '@playwright/test';
import { useShop } from './shop-api';

const row = (page: Page, text: string) => page.getByRole('row').filter({ hasText: text });

test('a resource that follows the conventions can be managed [spec: editing/conventional-resource]', async ({ page }) => {
  const { received } = await useShop(page);
  await page.goto('/r/orders?search=NEW');
  await expect(page.getByText('No record matches')).toBeVisible();

  await page.getByRole('button', { name: 'New', exact: true }).click();
  const form = page.getByRole('dialog');
  await expect(form.getByLabel('id', { exact: true })).toHaveCount(0);
  await form.getByLabel('reference').fill('NEW-1');
  await form.getByRole('group').filter({ hasText: 'shipping' }).getByRole('button', { name: 'Add', exact: true }).first().click();
  await form.getByLabel('city').fill('Oslo');
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(row(page, 'NEW-1')).toBeVisible();
  expect(received.find(({ method }) => method === 'POST')!.body).toEqual({ reference: 'NEW-1', shipping: { city: 'Oslo' } });

  await page.getByRole('link', { name: '24', exact: true }).click();
  await expect(page.getByText('Oslo')).toBeVisible();
  await page.getByRole('button', { name: 'Edit' }).click();
  await form.getByLabel('reference').fill('NEW-2');
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByText('NEW-2')).toBeVisible();
  expect(received.find(({ method }) => method === 'PATCH')!.body).toEqual({ reference: 'NEW-2' });

  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL(/\/r\/orders$/);
  await expect(row(page, 'ORD-001')).toBeVisible();
  expect(received.slice(received.findIndex(({ method }) => method === 'DELETE')).map(({ url }) => url.split('?')[0])).toEqual(['/orders/24', '/orders']);
  await page.getByRole('searchbox', { name: 'Search Orders' }).fill('NEW');
  await page.keyboard.press('Enter');
  await expect(page.getByText('No record matches')).toBeVisible();
});

test('an action of a record is a button [spec: editing/action-of-a-record]', async ({ page }) => {
  await useShop(page);
  await page.goto('/r/orders/2');
  await page.getByRole('button', { name: 'Cancel order' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Run' }).click();
  await expect(page.getByRole('dialog').getByText('"status": "cancelled"')).toBeVisible();
  await page.getByRole('button', { name: 'Done' }).click();
  await expect(page.getByRole('main').getByText('cancelled')).toBeVisible();
});

test('a refused value is marked at its field, and nothing entered is lost [spec: editing/refused-value-marked]', async ({ page }) => {
  const { received } = await useShop(page);
  await page.goto('/r/orders?panel=new');
  const form = page.getByRole('dialog');
  await form.getByLabel('reference').fill('AB');
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(form.getByText('Use at least 3 characters.')).toBeVisible();
  expect(received.filter(({ method }) => method === 'POST')).toEqual([]);

  await form.getByLabel('reference').fill('ORD-001');
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(form.getByRole('group').filter({ has: page.getByLabel('reference') }).getByText('is already in use')).toBeVisible();
  await expect(form.getByLabel('reference')).toHaveValue('ORD-001');
});

test('leaving a form with unsent changes asks first [spec: editing/unsent-changes]', async ({ page }) => {
  await useShop(page);
  await page.goto('/r/orders');
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await page.getByLabel('reference').fill('ORD-900');
  await page.goBack();
  await page.getByRole('button', { name: 'Keep editing' }).click();
  await expect(page.getByRole('alertdialog')).toHaveCount(0);
  await expect(page.getByLabel('reference')).toHaveValue('ORD-900');

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Discard' }).click();
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await expect(page).toHaveURL(/\/r\/orders$/);
});

test('records without a list can be managed [spec: editing/record-without-a-list]', async ({ page }) => {
  const form = page.getByRole('dialog');
  await page.goto('/s/petstore3/r/user');
  await page.getByRole('button', { name: 'New', exact: true }).click();
  await form.getByLabel('username').fill('ada');
  await form.getByLabel('firstName').fill('Ada');
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(page).toHaveURL(/\/r\/user\/ada$/);

  await page.getByRole('button', { name: 'Edit' }).click();
  await form.getByLabel('firstName').fill('Grace');
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('main').getByText('Grace')).toBeVisible();

  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page).toHaveURL(/\/r\/user$/);
  await expect(page.getByRole('region', { name: 'Opened before' })).toHaveCount(0);
  await page.getByLabel('username').fill('ada');
  await page.getByRole('button', { name: 'Open' }).click();
  await expect(page.getByRole('alert')).toContainText('404');
});

test('a single object is read and changed on its own page [spec: editing/single-object]', async ({ page }) => {
  await page.goto('/s/kubernetes/r/apis/apps/v1/namespaces/default/deployments/deployment-1');
  await page.getByRole('region', { name: 'Related' }).getByRole('link', { name: /^Scale/ }).click();
  await expect(page.getByRole('heading', { name: 'Scale' })).toBeVisible();
  await page.getByRole('button', { name: 'Edit' }).click();
  const replicas = page.getByRole('dialog').getByLabel('replicas', { exact: true }).first();
  await replicas.fill('4321');
  await page.getByRole('button', { name: 'Save changes' }).click();
  await expect(page.getByRole('main').getByText(/^4,?321$/)).toBeVisible();

  await page.goto('/s/github/r/meta');
  await expect(page.getByRole('region', { name: 'GitHub meta' })).toBeVisible();
  await expect(page.getByRole('main').getByRole('button', { name: /new|create|edit|delete/i })).toHaveCount(0);
});

test('a single object can be deleted and created again [spec: editing/object-deleted-and-created]', async ({ page }) => {
  await page.goto('/s/github/r/repos/ada/Hello-World/branches/main/protection');
  await expect(page.getByRole('region', { name: 'Branch protection' })).toBeVisible();
  await page.getByRole('button', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(page.getByText('Branch protection: nothing here yet')).toBeVisible();

  await page.getByRole('button', { name: 'Create' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('enforce_admins').selectOption('Yes');
  await form.getByRole('button', { name: 'Create' }).click();
  await expect(page.getByRole('region', { name: 'Branch protection' }).getByText('enforce_admins')).toBeVisible();
});
