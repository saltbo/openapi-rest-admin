import { expect, test } from '@playwright/test';

test('the records of an API that needs a key are managed without one [spec: simulation/managed-without-a-key]', async ({ page, baseURL }) => {
  const elsewhere: string[] = [];
  page.on('request', (request) => {
    const { origin, protocol } = new URL(request.url());
    if (protocol.startsWith('http') && origin !== new URL(baseURL!).origin) elsewhere.push(request.url());
  });
  const row = (text: string) => page.getByRole('row').filter({ hasText: text });
  const save = (name: string | RegExp) => page.getByRole('dialog').getByRole('button', { name });
  const nameField = page.getByRole('textbox', { name: 'name', exact: true });

  await page.goto('/');
  await page.getByRole('link', { name: 'Stripe Admin' }).click();
  await page.getByRole('menuitem', { name: 'Customers' }).click();
  await expect(row('customer-10')).toBeVisible();
  await page.getByRole('button', { name: '下一页' }).click();
  await expect(row('customer-11')).toBeVisible();
  await page.getByRole('button', { name: '上一页' }).click();

  await page.getByRole('button', { name: '添加新项' }).click();
  await nameField.fill('Grace & Co');
  await save(/保\s*存/).click();
  await row('Grace & Co').getByRole('button', { name: '编辑' }).click();
  await nameField.fill('Hopper & Co');
  await save('更新').click();
  await expect(row('Grace & Co')).toHaveCount(0);

  await row('Hopper & Co').getByRole('button', { name: '查看' }).click();
  await expect(page).toHaveURL(/\/stripe\/r\/v1\/customers\/customer-25$/);
  await expect(page.getByText('Hopper & Co', { exact: true })).toBeVisible();

  await page.goBack();
  await row('Hopper & Co').getByRole('button', { name: '删除' }).click();
  await save(/删\s*除/).click();
  await expect(row('Hopper & Co')).toHaveCount(0);
  await expect(row('customer-10')).toBeVisible();
  expect(elsewhere).toEqual([]);
});

test('the site says whether its data is simulated or real [spec: simulation/says-which-data]', async ({ page }) => {
  const source = page.getByRole('complementary', { name: '数据来源' });

  await page.goto('/r/books/3');
  await expect(page.getByText('Italo Calvino')).toBeVisible();
  await expect(source).toContainText('真实 API');
  await expect(source).not.toContainText('模拟数据');

  await page.goto('/stripe/r/v1/customers/customer-3');
  await expect(page.getByText('customer-3').first()).toBeVisible();
  await expect(source).toContainText('模拟数据');
  await expect(source).not.toContainText('真实 API');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/stripe/r/v1/customers');
  await page.getByRole('button', { name: '添加新项' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const mark = page.getByRole('note').filter({ hasText: '模拟数据' });
  await expect(mark).toBeInViewport({ ratio: 1 });
});
