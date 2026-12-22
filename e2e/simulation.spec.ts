import { expect, test } from '@playwright/test';

test.use({ locale: 'zh-CN' });

test('the records of an API that needs a key are managed without one [spec: simulation/managed-without-a-key]', async ({ page, baseURL }) => {
  const elsewhere: string[] = [];
  page.on('request', (request) => {
    const { origin, protocol } = new URL(request.url());
    if (protocol.startsWith('http') && origin !== new URL(baseURL!).origin) elsewhere.push(request.url());
  });
  const row = (text: string) => page.getByRole('row').filter({ hasText: text });
  const form = page.getByRole('dialog');
  const nameField = form.getByRole('textbox', { name: 'name', exact: true });
  const choose = async (text: string, item: string) => {
    await row(text).getByRole('button', { name: '操作' }).click();
    await page.getByRole('menuitem', { name: item }).click();
  };

  await page.goto('/');
  await page.getByRole('link', { name: /^Stripe/ }).click();
  await page.getByRole('navigation', { name: '资源' }).getByRole('link', { name: 'Customers', exact: true }).click();
  await expect(row('customer-10')).toBeVisible();
  await page.getByRole('button', { name: '下一页' }).click();
  await expect(row('customer-11')).toBeVisible();
  await page.getByRole('button', { name: '上一页' }).click();

  await page.getByRole('button', { name: '新建' }).click();
  await nameField.fill('Grace & Co');
  await form.getByRole('button', { name: '创建' }).click();
  await choose('Grace & Co', '编辑');
  await nameField.fill('Hopper & Co');
  await form.getByRole('button', { name: '保存修改' }).click();
  await expect(row('Grace & Co')).toHaveCount(0);

  await row('Hopper & Co').getByRole('link', { name: 'customer-25' }).click();
  await expect(page).toHaveURL(/\/s\/stripe\/r\/v1\/customers\/customer-25$/);
  await expect(page.getByRole('heading', { name: 'Hopper & Co', exact: true })).toBeVisible();

  await page.goBack();
  await choose('Hopper & Co', '删除');
  await page.getByRole('alertdialog').getByRole('button', { name: '删除' }).click();
  await expect(row('Hopper & Co')).toHaveCount(0);
  await expect(row('customer-10')).toBeVisible();
  expect(elsewhere).toEqual([]);
});

test('the site says whether its data is simulated or real [spec: simulation/says-which-data]', async ({ page }) => {
  const source = page.getByRole('complementary', { name: '数据来源' });

  await page.goto('/live/s/bookstore/r/books/3');
  await expect(page.getByText('Italo Calvino')).toBeVisible();
  await expect(source).toContainText('真实 API');
  await expect(source).not.toContainText('模拟数据');

  await page.goto('/s/stripe/r/v1/customers/customer-3');
  await expect(page.getByText('customer-3').first()).toBeVisible();
  await expect(source).toContainText('模拟数据');
  await expect(source.locator('strong')).toHaveText('模拟数据');

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/s/stripe/r/v1/customers');
  await page.getByRole('button', { name: '新建' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  const mark = page.getByRole('note').filter({ hasText: '模拟数据' });
  await expect(mark).toBeInViewport({ ratio: 1 });
});

test('simulated data asks for no credentials [spec: simulation/asks-for-no-credentials]', async ({ page }) => {
  await page.goto('/s/stripe/r/v1/customers');
  await page.getByRole('banner').getByRole('button', { name: '服务器', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('https://api.stripe.com');
  await expect(page.getByRole('dialog').getByRole('textbox')).toHaveCount(0);
  await expect(page.getByRole('dialog')).not.toContainText('凭据');
});
