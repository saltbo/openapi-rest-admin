import { expect, test } from '@playwright/test';
import { usePetstore } from './petstore';

test('an adapter makes the pets of Petstore 3 manageable [spec: adapters/collection-without-a-list]', async ({ page }) => {
  await usePetstore(page);
  await page.goto('/');

  await page.getByRole('navigation', { name: 'Resources' }).getByRole('link', { name: 'Pets', exact: true }).click();
  const row = (name: string) => page.getByRole('row').filter({ hasText: name });
  await expect(row('Biscuit')).toBeVisible();
  await expect(row('Pepper')).toHaveCount(0);

  await page.getByRole('button', { name: 'New' }).click();
  const form = page.getByRole('dialog');
  await form.getByLabel('id', { exact: true }).fill('3');
  await form.getByLabel('name', { exact: true }).fill('Waffles');
  await form.getByLabel('status', { exact: true }).selectOption('available');
  await form.getByRole('button', { name: 'Create' }).click();
  await row('Waffles').getByRole('button', { name: 'Actions for 3' }).click();
  await page.getByRole('menuitem', { name: 'Edit' }).click();
  await form.getByLabel('name', { exact: true }).fill('Pancake');
  await form.getByRole('button', { name: 'Save changes' }).click();
  await expect(row('Waffles')).toHaveCount(0);

  await row('Pancake').getByRole('link', { name: '3', exact: true }).click();
  await expect(page).toHaveURL(/\/r\/pet\/3$/);
  await expect(page.getByRole('heading', { name: 'Pancake', exact: true })).toBeVisible();

  await page.goBack();
  await row('Pancake').getByRole('button', { name: 'Actions for 3' }).click();
  await page.getByRole('menuitem', { name: 'Delete' }).click();
  await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click();
  await expect(row('Pancake')).toHaveCount(0);
  await expect(row('Biscuit')).toBeVisible();
});
