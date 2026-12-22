import { expect, type Page } from '@playwright/test';
import { recordConsole } from './console-recorder';
import { credentials, useIdentityProvider } from './identity-provider';
import { apiKey, enterKey, test } from './vendor-api';

const secrets = [...Object.values(credentials), /authorization/i, /bearer/i];

const traces = (page: Page) =>
  page.evaluate(() => JSON.stringify([location.href, { ...localStorage }, { ...sessionStorage }, document.cookie]));

const signIn = async (page: Page) => {
  await page.goto('/');
  await page.getByRole('button', { name: 'Sign in' }).click();
};

test('a signed-in session keeps its credentials out of the console [spec: credentials/session-stays-out-of-the-console]', async ({ page }) => {
  const output = await recordConsole(page);
  await useIdentityProvider(page, 'accepts');
  await signIn(page);
  await expect(page.getByText('Ada Lovelace')).toBeVisible();

  const listed = page.waitForRequest('**/api/books?**');
  await page.getByRole('navigation', { name: 'Resources' }).getByRole('link', { name: 'Books' }).click();
  expect((await listed).headers().authorization).toBe(`Bearer ${credentials.accessToken}`);
  await expect(page.getByRole('cell', { name: 'Invisible Cities' })).toBeVisible();

  for (const secret of secrets) expect(output()).not.toMatch(secret);
});

test('a refused sign-in keeps its credentials out of the console [spec: credentials/refused-sign-in-stays-out-of-the-console]', async ({ page }) => {
  const output = await recordConsole(page);
  await useIdentityProvider(page, 'refuses');
  await signIn(page);
  await expect(page.getByText('The sign-in did not work')).toBeVisible();

  expect(output()).toContain('invalid_grant');
  for (const secret of secrets) expect(output()).not.toMatch(secret);
});

test('a reload resumes a session that was never stored [spec: credentials/reload-resumes-the-session]', async ({ page }) => {
  await useIdentityProvider(page, 'accepts');
  await signIn(page);
  await expect(page.getByText('Ada Lovelace')).toBeVisible();
  const kept = await traces(page);
  for (const secret of Object.values(credentials)) expect(kept).not.toContain(secret);
  expect(kept).not.toContain('code_verifier');

  const listed = page.waitForRequest('**/api/books?**');
  await page.goto('/r/books');
  expect((await listed).headers().authorization).toBe(`Bearer ${credentials.accessToken}`);
  await page.getByRole('button', { name: 'Ada Lovelace' }).click();
  const signedOut = page.waitForRequest('https://identity.example.test/logout**');
  await page.getByRole('menuitem', { name: 'Sign out' }).click();
  expect((await signedOut).url()).toBe('https://identity.example.test/logout?client_id=site');
});

test('entered credentials open the API and are kept nowhere [spec: credentials/entered-ones-leave-no-trace]', async ({ page, stripe }) => {
  const output = await recordConsole(page);
  await page.goto('/r/v1/customers');
  await enterKey(page);
  await expect(page.getByRole('cell', { name: 'Ada', exact: true })).toBeVisible();

  const encoded = stripe.received.at(-1)!.headers.authorization!.replace('Basic ', '');
  const everywhere = (await traces(page)) + output();
  for (const secret of [apiKey, encoded]) expect(everywhere).not.toContain(secret);

  await page.reload();
  await expect(page.getByRole('alert')).toContainText('401');
});

test('credentials do not follow a redirect [spec: credentials/not-carried-by-a-redirect]', async ({ page, redirecting }) => {
  await page.goto('/r/v1/customers');
  await enterKey(page, 'key', 'X-Api-Key');

  await expect(page.getByRole('alert')).toContainText('redirected the request');
  expect(redirecting.received.at(-1)!.headers['x-api-key']).toBe(apiKey);
  expect(redirecting.elsewhere.received.filter(({ headers }) => headers['x-api-key'])).toEqual([]);
});
