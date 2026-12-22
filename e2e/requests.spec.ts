import { expect } from '@playwright/test';
import { enterKey, test } from './vendor-api';

test('a refused request shows the status and reason the API gave [spec: requests/refusal-shown-as-given]', async ({ page, stripe }) => {
  await page.goto('/r/v1/customers');

  await expect(page.getByRole('alert')).toContainText('401 Unauthorized');
  await expect(page.getByRole('alert')).toContainText('You did not provide an API key.');
  expect(stripe.received).toHaveLength(1);
});

test('an API that takes forms can be paged and added to [spec: requests/form-encoded-api]', async ({ page, stripe }) => {
  await page.goto('/r/v1/customers');
  await enterKey(page);
  await expect(page.getByRole('cell', { name: 'Ada', exact: true })).toBeVisible();

  await page.getByRole('button', { name: '下一页' }).click();
  await expect(page.getByRole('cell', { name: 'Liam', exact: true })).toBeVisible();
  expect(stripe.received.at(-1)!.url).toBe('/v1/customers?starting_after=cus_10&limit=10');
  await expect(page.getByRole('button', { name: '下一页' })).toBeDisabled();

  await page.getByRole('button', { name: '添加新项' }).click();
  await page.getByRole('textbox', { name: 'name', exact: true }).fill('Grace & Co');
  await page.getByRole('dialog').getByRole('button', { name: /保\s*存/ }).click();
  await page.getByRole('button', { name: '上一页' }).click();
  await expect(page.getByRole('cell', { name: 'Grace & Co' })).toBeVisible();

  const sent = stripe.received.find(({ method }) => method === 'POST')!;
  expect(sent.headers['content-type']).toBe('application/x-www-form-urlencoded');
  expect(new URLSearchParams(sent.body).get('name')).toBe('Grace & Co');
});
