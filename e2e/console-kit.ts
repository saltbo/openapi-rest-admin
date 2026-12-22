import { type ChildProcess, spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { chmod, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { createServer, type IncomingHttpHeaders, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createInterface } from 'node:readline';
import { fileURLToPath } from 'node:url';
import { expect, type Page, test as base } from '@playwright/test';

const program = fileURLToPath(new URL('../apps/console/dist/server/main.mjs', import.meta.url));
const image = process.env.E2E_IMAGE;
const text = { type: 'string' };

const run = (root: string, port: number) => {
  if (!image) return spawn('node', [program, root], { env: { ...process.env, PORT: String(port) } });
  const options = ['--rm', '--init', '--network', 'host', '--name', `console-${randomUUID()}`, '--env', `PORT=${port}`, '--volume', `${root}:/config:ro`];
  return spawn('docker', ['run', ...options, image]);
};

export interface Received {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
}

export interface FakeService {
  address: string;
  received: Received[];
  carrying: (secret: string) => Received[];
  stop: () => Promise<void>;
}

export interface ServiceTraits {
  collection: string;
  records: string[];
  scheme?: object;
  allowsOtherSites?: boolean;
  redirectsTo?: string;
}

export const keyIn = (name: string) => ({ type: 'apiKey', in: 'header', name });
export const token = { type: 'http', scheme: 'bearer' };

async function listen(handle: RequestListener): Promise<{ address: string; stop: () => Promise<void> }> {
  const server: Server = createServer(handle);
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return {
    address: `http://127.0.0.1:${(server.address() as AddressInfo).port}`,
    stop: () =>
      new Promise((resolve) => {
        server.close(() => resolve());
        server.closeAllConnections();
      }),
  };
}

function documentOf({ collection, scheme }: ServiceTraits) {
  const record = { type: 'object', properties: { id: { type: 'integer', readOnly: true }, name: text } };
  const json = (schema: object) => ({ content: { 'application/json': { schema } } });
  const answers = (schema: object) => ({ responses: { 200: { description: 'OK', ...json(schema) } } });
  const id = { name: 'id', in: 'path', required: true, schema: { type: 'integer' } };
  return {
    openapi: '3.0.3',
    info: { title: collection, version: '1' },
    paths: {
      [`/${collection}`]: { get: answers({ type: 'array', items: record }), post: { requestBody: json(record), ...answers(record) } },
      [`/${collection}/{id}`]: { get: { parameters: [id], ...answers(record) } },
    },
    ...(scheme && { components: { securitySchemes: { access: scheme } }, security: [{ access: [] }] }),
  };
}

export async function startService(traits: ServiceTraits): Promise<FakeService> {
  const { collection, scheme, allowsOtherSites = true, redirectsTo } = traits;
  const records = traits.records.map((name, index) => ({ id: index + 1, name }));
  const received: Received[] = [];
  const isAllowed = (headers: IncomingHttpHeaders) => {
    if (!scheme) return true;
    return 'name' in scheme ? Boolean(headers[String(scheme.name).toLowerCase()]) : /^Bearer ./.test(headers.authorization ?? '');
  };
  const { address, stop } = await listen(async (request, response) => {
    if (allowsOtherSites) {
      for (const name of ['origin', 'headers', 'methods']) response.setHeader(`access-control-allow-${name}`, name === 'headers' ? '*, authorization' : '*');
    }
    if (request.method === 'OPTIONS') return response.writeHead(allowsOtherSites ? 204 : 405).end();
    received.push({ method: request.method!, url: request.url!, headers: request.headers });
    const answer = (status: number, body: unknown) => response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    if (request.url === '/openapi.json') return answer(200, documentOf(traits));
    if (redirectsTo) return response.writeHead(307, { location: redirectsTo + request.url }).end();
    if (!isAllowed(request.headers)) return answer(401, { message: `${collection} needs a credential` });
    if (request.method === 'POST') {
      let body = '';
      for await (const chunk of request) body += chunk;
      const created = { id: records.length + 1, ...JSON.parse(body) };
      records.push(created);
      return answer(201, created);
    }
    const id = request.url!.split('/')[2];
    return answer(200, id ? records[Number(id) - 1] : records);
  });
  const carrying = (secret: string) => received.filter((request) => JSON.stringify(request).includes(secret));
  return { address, received, carrying, stop };
}

export interface FakeProvider {
  address: string;
  issued: string[];
  renewals: string[];
  stop: () => Promise<void>;
}

export async function startProvider({ lifetime = 3600, refreshes = true } = {}): Promise<FakeProvider> {
  const issued: string[] = [];
  const renewals: string[] = [];
  const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url');
  const { address, stop } = await listen(async (request, response) => {
    const url = new URL(request.url!, address);
    response.setHeader('access-control-allow-origin', '*');
    const answer = (body: unknown) => response.writeHead(200, { 'content-type': 'application/json' }).end(JSON.stringify(body));
    if (url.pathname === '/.well-known/openid-configuration') {
      return answer({ issuer: address, authorization_endpoint: `${address}/authorize`, token_endpoint: `${address}/token`, jwks_uri: `${address}/jwks` });
    }
    if (url.pathname === '/authorize') {
      const callback = new URL(url.searchParams.get('redirect_uri')!);
      callback.searchParams.set('code', 'authorization-grant');
      callback.searchParams.set('state', url.searchParams.get('state')!);
      return response.writeHead(302, { location: callback.href }).end();
    }
    if (url.pathname !== '/token') return response.writeHead(404).end();
    let body = '';
    for await (const chunk of request) body += chunk;
    if (issued.length > 0) renewals.push(new URLSearchParams(body).get('grant_type')!);
    const accessToken = `shared-token-${issued.length + 1}`;
    issued.push(accessToken);
    const now = Math.floor(Date.now() / 1000);
    const claims = { iss: address, aud: 'console', sub: 'ada', name: 'Ada Lovelace', iat: now, exp: now + lifetime };
    return answer({
      access_token: accessToken,
      ...(refreshes && { refresh_token: `refresh-${issued.length}` }),
      id_token: `${encode({ alg: 'none' })}.${encode(claims)}.`,
      token_type: 'Bearer',
      expires_in: lifetime,
    });
  });
  return { address, issued, renewals, stop };
}

export interface RunningConsole {
  address: string;
  output: () => string;
  restart: (config: object) => Promise<void>;
  stop: () => Promise<void>;
}

export async function startConsole(config: object | string): Promise<RunningConsole> {
  const root = await mkdtemp(join(tmpdir(), 'console-'));
  await chmod(root, 0o755);
  let running: ChildProcess;
  let port = 0;
  let output = '';
  const start = async (given: object | string) => {
    await writeFile(join(root, 'console.yaml'), typeof given === 'string' ? given : JSON.stringify(given));
    running = run(root, port);
    running.stderr!.on('data', (chunk) => (output += chunk));
    port = await new Promise<number>((resolve, reject) => {
      running.once('exit', () => reject(new Error(`The console stopped:\n${output}`)));
      createInterface({ input: running.stdout! }).on('line', (line) => {
        output += `${line}\n`;
        const event = JSON.parse(line);
        if (event.event === 'listening') resolve(event.port);
      });
    });
  };
  const stop = async () => {
    running.removeAllListeners('exit');
    const stopped = new Promise((resolve) => running.once('exit', resolve));
    running.kill('SIGTERM');
    await stopped;
  };
  await start(config);
  return {
    address: `http://127.0.0.1:${port}`,
    output: () => output,
    restart: async (changed) => {
      await stop();
      await start(changed);
    },
    stop: async () => {
      await stop();
      await rm(root, { recursive: true });
    },
  };
}

export const entryOf = (id: string, name: string, address: string, more: object = {}) => ({
  id,
  name,
  openapiDocUrl: `${address}/openapi.json`,
  server: address,
  ...more,
});

async function recordViolations(page: Page): Promise<string[]> {
  const violations: string[] = [];
  await page.exposeFunction('recordViolation', (violation: string) => violations.push(violation));
  await page.addInitScript(() => {
    const { recordViolation } = window as unknown as { recordViolation: (violation: string) => void };
    document.addEventListener('securitypolicyviolation', ({ effectiveDirective, blockedURI }) => recordViolation(`${effectiveDirective} ${blockedURI}`));
  });
  return violations;
}

interface Kit {
  service: (traits: ServiceTraits) => Promise<FakeService>;
  provider: (traits?: Parameters<typeof startProvider>[0]) => Promise<FakeProvider>;
  open: (config: object | string) => Promise<RunningConsole>;
  page: (html: string) => Promise<{ address: string }>;
}

export const test = base.extend<{ kit: Kit }>({
  permissions: ['local-network-access'],
  kit: async ({ page }, use) => {
    const violations = await recordViolations(page);
    const running: { stop: () => Promise<void> }[] = [];
    const keep = <Started extends { stop: () => Promise<void> }>(started: Started): Started => {
      running.push(started);
      return started;
    };
    await use({
      service: async (traits) => keep(await startService(traits)),
      provider: async (traits) => keep(await startProvider(traits)),
      open: async (config) => keep(await startConsole(config)),
      page: async (html) => keep(await listen((_, response) => response.writeHead(200, { 'content-type': 'text/html' }).end(html))),
    });
    await Promise.all(running.map(({ stop }) => stop()));
    expect(violations).toEqual([]);
  },
});
