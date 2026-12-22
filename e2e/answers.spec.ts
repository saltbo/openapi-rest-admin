import { readFile } from 'node:fs/promises';
import { expect, test } from '@playwright/test';
import { embedAdmin } from './admin-page';

const api = 'https://pages.example.test';
const elsewhere = 'https://elsewhere.example.test/seen.png';
const markup = `<h1>Welcome</h1><script>window.ran = true</script><img src="${elsewhere}" onerror="window.ran = true">`;
const gives = (mediaType: string) => ({ responses: { 200: { description: 'OK', content: { [mediaType]: {} } } } });

test('a web page that an API answers with is only text [spec: answers/never-run-as-a-page]', async ({ page }) => {
  const seen: string[] = [];
  page.on('request', (request) => seen.push(request.url()));
  await page.route(`${api}/**`, (route) => {
    const { pathname } = new URL(route.request().url());
    const headers = { 'access-control-allow-origin': '*', 'access-control-expose-headers': '*', ...(pathname === '/export' && { 'content-disposition': 'attachment; filename="page.html"' }) };
    return route.fulfill({ contentType: 'text/html', headers, body: markup });
  });
  const paths = { '/welcome': { get: gives('text/html') }, '/render': { post: gives('text/html') }, '/export': { get: gives('application/octet-stream') } };
  const document = { openapi: '3.0.3', info: { title: 'Pages', version: '1' }, servers: [{ url: api }], paths };
  await page.route('**/pages.json', (route) => route.fulfill({ json: document }));
  await embedAdmin(page, { openapiDocUrl: '/pages.json' });

  await page.goto('/r/welcome');
  await expect(page.getByText(markup)).toBeVisible();

  await page.goto('/');
  await page.getByRole('link', { name: 'Actions' }).last().click();
  await page.getByRole('button', { name: 'Render' }).click();
  await page.getByRole('button', { name: 'Run' }).click();
  await expect(page.getByRole('dialog').getByText(markup)).toBeVisible();

  await page.goto('/r/export');
  const first = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download' }).click();
  const file = await first;
  expect(file.suggestedFilename()).toBe('page.html');
  expect(await readFile(await file.path(), 'utf8')).toBe(markup);
  await expect(page.getByText(markup)).toBeVisible();
  const again = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Save page.html' }).click({ modifiers: ['ControlOrMeta'] });
  await again;

  expect(await page.evaluate(() => 'ran' in window)).toBe(false);
  expect(seen).not.toContain(elsewhere);
  expect(page.context().pages()).toHaveLength(1);
});
