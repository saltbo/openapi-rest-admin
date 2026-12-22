import { expect, test } from '@playwright/test';

test('an API document opens as an admin for its resources [spec: resources/opened-from-the-document]', async ({ page }) => {
  await page.goto('/live/s/bookstore');

  await expect(page.getByRole('heading', { name: 'Bookstore', exact: true })).toBeVisible();

  await page.getByRole('navigation', { name: 'Resources' }).getByRole('link', { name: 'Books' }).click();
  await expect(page.getByRole('cell', { name: 'Invisible Cities' })).toBeVisible();

  await page.goto('/live/s/bookstore/r/books/3');
  await expect(page.getByText('Italo Calvino')).toBeVisible();
});
