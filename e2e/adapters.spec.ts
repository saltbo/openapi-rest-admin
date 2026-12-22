import { expect, test } from '@playwright/test';
import { usePetstore } from './petstore';

test('an adapter makes the pets of Petstore 3 manageable [spec: adapters/collection-without-a-list]', async ({ page }) => {
  await usePetstore(page);
  await page.goto('/');

  await page.getByRole('menuitem', { name: 'Pet' }).click();
  const row = (name: string) => page.getByRole('row').filter({ hasText: name });
  await expect(row('Biscuit')).toBeVisible();
  await expect(row('Pepper')).toHaveCount(0);

  await page.getByRole('button', { name: '添加新项' }).click();
  await page.locator('#root_id').fill('3');
  await page.locator('#root_name').fill('Waffles');
  await page.locator('#root_status').click();
  await page.locator('.ant-select-item').getByText('available').click();
  await page.getByRole('button', { name: '保存' }).click();
  await row('Waffles').getByRole('button', { name: '编辑' }).click();
  await page.locator('#root_name').fill('Pancake');
  await page.getByRole('button', { name: '更新' }).click();
  await expect(row('Waffles')).toHaveCount(0);

  await row('Pancake').getByRole('button', { name: '查看' }).click();
  await expect(page).toHaveURL(/\/r\/pet\/3$/);
  await expect(page.getByText('Pancake', { exact: true })).toBeVisible();

  await page.goBack();
  await row('Pancake').getByRole('button', { name: '删除' }).click();
  await page.getByRole('dialog').getByRole('button', { name: /删\s*除/ }).click();
  await expect(row('Pancake')).toHaveCount(0);
  await expect(row('Biscuit')).toBeVisible();
});
