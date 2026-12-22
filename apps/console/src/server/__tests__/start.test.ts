import { spawnSync } from 'node:child_process';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterEach, beforeEach, expect, it } from 'vitest';

const program = fileURLToPath(new URL('../../../dist/server/main.mjs', import.meta.url));
let root: string;

beforeEach(async () => (root = await mkdtemp(join(tmpdir(), 'console-start-'))));
afterEach(() => rm(root, { recursive: true }));

const start = () => spawnSync('node', [program, root], { encoding: 'utf8', timeout: 5000, env: { ...process.env, PORT: '0' } });

it('does not start with mistakes, and names the place of each [spec: services/mistaken-configuration-refused]', async () => {
  await writeFile(join(root, 'console.yaml'), 'services: [{ id: A, name: Orders, openapiDocUrl: /files/a.json, server: orders }]');

  const { status, stdout, stderr } = start();

  expect([status, stdout]).toEqual([1, '']);
  expect(stderr).toContain('config#/services/0/id');
  expect(stderr).toContain('config#/services/0/server');
});

it('does not start without a configuration', () => {
  const { status, stderr } = start();
  expect(status).toBe(1);
  expect(stderr).toContain(join(root, 'console.yaml'));
});
