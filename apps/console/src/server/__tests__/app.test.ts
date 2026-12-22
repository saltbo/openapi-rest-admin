import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, afterEach, beforeAll, expect, it } from 'vitest';
import { send, startConsole, stopAll } from './kit';

let root: string;
let roots: { pageRoot: string; filesRoot: string };

beforeAll(async () => {
  root = await mkdtemp(join(tmpdir(), 'console-app-'));
  roots = { pageRoot: join(root, 'page'), filesRoot: join(root, 'config/files') };
  await mkdir(join(roots.pageRoot, 'assets'), { recursive: true });
  await mkdir(roots.filesRoot, { recursive: true });
  await Promise.all([
    writeFile(join(roots.pageRoot, 'index.html'), '<div id="app">'),
    writeFile(join(roots.pageRoot, 'assets/a.js'), 'a'),
    writeFile(join(roots.filesRoot, 'orders.json'), '{"openapi":"3.0.3"}'),
    writeFile(join(root, 'config/console.yaml'), 'secret: beside the files'),
  ]);
});
afterEach(stopAll);
afterAll(() => rm(root, { recursive: true }));

const server = 'https://orders.example.com/v1';

it('answers every page address with the page, and says when a file is not there', async () => {
  const { address } = await startConsole([{ server }], roots);

  for (const path of ['/', '/s/orders/r/orders?page=2', '/auth/callback?state=1']) expect((await send(address + path)).body).toBe('<div id="app">');
  expect((await send(`${address}/assets/a.js`)).headers['cache-control']).toContain('immutable');
  expect((await send(`${address}/files/orders.json`)).body).toBe('{"openapi":"3.0.3"}');
  for (const path of ['/assets/b.js', '/files/none.json']) expect((await send(address + path)).status, path).toBe(404);
  expect((await send(`${address}/health`)).body).toBe('{"status":"ok"}');
});

it.each(['/files/../console.yaml', '/files/..%2fconsole.yaml', '/files/%2e%2e/console.yaml', '/files/..%5cconsole.yaml', '/files//../console.yaml', '/assets/..%2f..%2fconfig/console.yaml'])(
  'does not give files beside the published ones: %s',
  async (path) => {
    const { address } = await startConsole([{ server }], roots);

    expect((await send(address, { path })).body).not.toContain('secret');
  },
);

it('lets the page reach the configured addresses and no others', async () => {
  const { address } = await startConsole([{ server, openapiDocUrl: 'https://docs.example.com/orders.json' }, { server: 'https://stock.example.com', forwarded: true }], roots);

  const policy = String((await send(address)).headers['content-security-policy']);

  expect(policy).toContain("connect-src 'self' https://docs.example.com https://orders.example.com;");
  expect(policy).toContain("script-src 'self' 'unsafe-eval';");
  expect(policy).toContain("style-src 'self';");
});

it('names requests itself, and takes no name from the browser', async () => {
  const { address, events } = await startConsole([{ server }], roots);

  const { headers } = await send(address, { headers: { 'request-id': 'chosen' } });

  expect(headers['request-id']).toMatch(/^[0-9a-f-]{36}$/);
  expect(events).toEqual([{ event: 'request', requestId: headers['request-id'], route: 'page', method: 'GET', status: 200, ms: expect.any(Number) }]);
});
