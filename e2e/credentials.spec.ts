import { expect, test, type Page } from '@playwright/test';
import { recordConsole } from './console-recorder';
import { credentials, useIdentityProvider } from './identity-provider';

const secrets = [...Object.values(credentials), /authorization/i, /bearer/i];

const signIn = async (page: Page) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Login' }).click();
};

test('a signed-in session keeps its credentials out of the console [spec: credentials/session-stays-out-of-the-console]', async ({ page }) => {
  const output = await recordConsole(page);
  await useIdentityProvider(page, 'accepts');
  await signIn(page);
  await expect(page.getByText('Ada Lovelace')).toBeVisible();

  const listed = page.waitForRequest('**/api/books?**');
  await page.getByRole('menuitem', { name: 'Books' }).click();
  expect((await listed).headers().authorization).toBe(`Bearer ${credentials.accessToken}`);
  await expect(page.getByRole('cell', { name: 'Invisible Cities' })).toBeVisible();

  for (const secret of secrets) expect(output()).not.toMatch(secret);
});

test('a refused sign-in keeps its credentials out of the console [spec: credentials/refused-sign-in-stays-out-of-the-console]', async ({ page }) => {
  const output = await recordConsole(page);
  await useIdentityProvider(page, 'refuses');
  await signIn(page);
  await expect(page.getByText('Authentication Error')).toBeVisible();

  expect(output()).toContain('invalid_grant');
  for (const secret of secrets) expect(output()).not.toMatch(secret);
});
