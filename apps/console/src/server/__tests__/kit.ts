import { createServer, type IncomingHttpHeaders, request, type RequestListener, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { serve } from '@hono/node-server';
import type { ConsoleService } from 'openapi-rest-admin';
import { readConsoleConfig } from 'openapi-rest-admin';
import { createApp } from '../app';
import { exchange } from '../exchange';

export interface Received {
  method: string;
  url: string;
  headers: IncomingHttpHeaders;
  body: string;
}

export interface Answered {
  status: number;
  headers: IncomingHttpHeaders;
  body: string;
}

const running: Server[] = [];

export async function stopAll(): Promise<void> {
  const stopping = running.splice(0).map((server) => {
    const closed = new Promise((resolve) => server.close(resolve));
    server.closeAllConnections();
    return closed;
  });
  await Promise.all(stopping);
}

async function addressOf(server: Server): Promise<string> {
  running.push(server);
  if (!server.listening) await new Promise((resolve) => server.once('listening', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

export async function startService(answer: RequestListener = (_, response) => response.end('[]')) {
  const received: Received[] = [];
  const server = createServer(async (incoming, response) => {
    let body = '';
    for await (const chunk of incoming) body += chunk;
    received.push({ method: incoming.method!, url: incoming.url!, headers: incoming.headers, body });
    answer(incoming, response);
  });
  return { received, address: await addressOf(server.listen(0, '127.0.0.1')) };
}

export async function startConsole(services: Partial<ConsoleService>[], roots: { pageRoot?: string; filesRoot?: string } = {}) {
  const events: object[] = [];
  const config = readConsoleConfig({
    services: services.map((service, index) => ({ id: `s${index + 1}`, name: `Service ${index + 1}`, openapiDocUrl: `${service.server}/openapi.json`, ...service })),
  });
  const app = createApp({ config, pageRoot: 'no-page', exchange, record: (event) => events.push(event), ...roots });
  const address = await addressOf(serve({ fetch: app.fetch, port: 0, hostname: '127.0.0.1' }) as Server);
  return { address, events };
}

export function send(address: string, { method = 'GET', headers = {}, body, path }: { method?: string; headers?: Record<string, string>; body?: string; path?: string } = {}): Promise<Answered> {
  return new Promise((resolve, reject) => {
    const outgoing = request(address, { method, headers, agent: false, ...(path !== undefined && { path }) }, async (incoming) => {
      let text = '';
      for await (const chunk of incoming) text += chunk;
      resolve({ status: incoming.statusCode!, headers: incoming.headers, body: text });
    });
    outgoing.on('error', reject);
    outgoing.end(body);
  });
}
