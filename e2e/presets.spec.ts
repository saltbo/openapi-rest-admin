import { expect, type Page } from '@playwright/test';
import { test } from './console-kit';

const resources = (page: Page) => page.getByRole('navigation', { name: 'Resources' }).getByRole('link');

test('the first page says what is covered, and from which documents [spec: presets/facts-of-each]', async ({ page }) => {
  await page.goto('/');
  const petstore = page.getByRole('listitem').filter({ hasText: 'Petstore 3' });
  await expect(petstore).toContainText(/1 resource · \d+% of operations covered · version 1\.0\.27 · with an adapter · simulated or real data/);

  await page.getByRole('link', { name: 'Documents and licences' }).click();
  const source = page.getByRole('listitem').filter({ hasText: 'Petstore 3' });
  await expect(source).toContainText('Apache-2.0');
  await expect(source.getByRole('link', { name: 'https://petstore3.swagger.io/api/v3/openapi.json' })).toBeVisible();
});

test('the code and the configuration of an admin open the same admin elsewhere [spec: handover/runs-elsewhere]', async ({ page, kit }) => {
  await page.goto('/live/s/bookstore');
  await expect(resources(page)).not.toHaveCount(0);
  const shown = await resources(page).allTextContents();
  await page.getByRole('button', { name: 'Use in your project' }).click();
  const code = (await page.getByRole('region', { name: 'index.html' }).textContent())!;
  await page.getByRole('tab', { name: 'Console' }).click();
  const configuration = (await page.getByRole('region', { name: 'console.yaml' }).textContent())!;

  const [embedded, running] = await Promise.all([kit.page(code), kit.open(configuration)]);
  for (const address of [embedded.address, `${running.address}/s/bookstore`]) {
    await page.goto(address);
    await expect(resources(page)).toHaveText(shown);
    await resources(page).filter({ hasText: 'Books' }).click();
    await expect(page.getByRole('cell', { name: 'Invisible Cities' })).toBeVisible();
  }
});
