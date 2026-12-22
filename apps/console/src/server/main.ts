import { existsSync } from 'node:fs';
import { readFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { serve } from '@hono/node-server';
import { readConsoleConfig } from 'openapi-rest-admin';
import { createApp } from './app';
import { exchange } from './exchange';

const CONFIG_FILE = 'console.yaml';
const record = (event: object) => console.log(JSON.stringify({ at: new Date().toISOString(), ...event }));

const port = Number(process.env.PORT ?? 8080);
if (!Number.isInteger(port) || port < 0 || port > 65535) {
  console.error(`The console did not start, because PORT is "${process.env.PORT}", which is not the number of a port.`);
  process.exit(1);
}

const configRoot = resolve(process.argv[2] ?? '/config');
const configPath = join(configRoot, CONFIG_FILE);
const filesRoot = join(configRoot, 'files');

try {
  const config = readConsoleConfig(await readFile(configPath, 'utf8'));
  const app = createApp({
    config,
    pageRoot: join(import.meta.dirname, '../page'),
    filesRoot: existsSync(filesRoot) ? filesRoot : undefined,
    exchange,
    record,
  });
  const server = serve({ fetch: app.fetch, port }, ({ port }) => {
    record({ event: 'listening', version: process.env.VERSION, commit: process.env.COMMIT, port, services: config.services.map(({ id }) => id), forwarded: config.services.filter(({ forwarded }) => forwarded).map(({ id }) => id) });
  });
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => server.close(() => process.exit(0)));
} catch (error) {
  console.error(`The console did not start, because ${configPath} could not be used:\n${(error as Error).message}`);
  process.exit(1);
}
