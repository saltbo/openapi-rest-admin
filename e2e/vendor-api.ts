import { readFileSync } from 'node:fs';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { type Page, test as base } from '@playwright/test';
import { embedAdmin } from './admin-page';

const fixture = new URL('../packages/openapi-rest-admin/src/shared/api/openapi/__tests__/fixtures/stripe.json', import.meta.url);

export interface ReceivedRequest {
  method: string;
  url: string;
  headers: IncomingMessage['headers'];
  body: string;
}

export interface VendorApi {
  address: string;
  received: ReceivedRequest[];
}

export const apiKey = 'sk_test_51d0c8';
const authorization = `Basic ${Buffer.from(`${apiKey}:`).toString('base64')}`;

type Handler = (request: ReceivedRequest, response: ServerResponse) => void;

const answer = (response: ServerResponse, status: number, body: unknown) => {
  response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(body));
};

function customers(): Handler {
  const records = ['Ada', 'Brian', 'Chen', 'Dana', 'Emil', 'Fay', 'Gita', 'Hugo', 'Ines', 'Jun', 'Kira', 'Liam'].map((name, index) => ({
    id: `cus_${index + 1}`,
    object: 'customer',
    name,
    created: 1700000000,
    livemode: false,
  }));
  return ({ method, url, headers, body }, response) => {
    if (headers.authorization !== authorization) return answer(response, 401, { error: { message: 'You did not provide an API key.' } });
    if (method === 'POST') {
      const record = { ...records[0], id: `cus_${records.length + 1}`, name: new URLSearchParams(body).get('name')! };
      records.unshift(record);
      return answer(response, 200, record);
    }
    const { pathname, searchParams: query } = new URL(url, 'http://localhost');
    const opened = records.find(({ id }) => pathname === `/v1/customers/${id}`);
    if (opened) return answer(response, 200, opened);
    const start = records.findIndex(({ id }) => id === query.get('starting_after')) + 1;
    const end = start + Number(query.get('limit') ?? 10);
    return answer(response, 200, { object: 'list', url: '/v1/customers', data: records.slice(start, end), has_more: end < records.length });
  };
}

async function listen(server: Server): Promise<string> {
  await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
  return `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
}

async function startVendor(handle: Handler, securityScheme?: object): Promise<VendorApi & { server: Server }> {
  const received: ReceivedRequest[] = [];
  const document = JSON.parse(readFileSync(fixture, 'utf8'));
  if (securityScheme) {
    document.components.securitySchemes = { key: securityScheme };
    document.security = [{ key: [] }];
  }
  const server = createServer(async (request, response) => {
    response.setHeader('access-control-allow-origin', '*');
    response.setHeader('access-control-allow-headers', 'authorization, content-type, x-api-key');
    response.setHeader('access-control-allow-private-network', 'true');
    if (request.method === 'OPTIONS') return response.writeHead(204).end();
    if (request.url === '/openapi.json') return answer(response, 200, { ...document, servers: [{ url: '/' }] });
    let body = '';
    for await (const chunk of request) body += chunk;
    const entry = { method: request.method!, url: request.url!, headers: request.headers, body };
    received.push(entry);
    handle(entry, response);
  });
  return { address: await listen(server), received, server };
}

export const test = base.extend<{ stripe: VendorApi; redirecting: VendorApi & { elsewhere: VendorApi } }>({
  permissions: ['local-network-access'],
  stripe: async ({ page }, use) => {
    const vendor = await startVendor(customers());
    await openDocument(page, vendor);
    await use(vendor);
    vendor.server.close();
  },
  redirecting: async ({ page }, use) => {
    const elsewhere = await startVendor(customers());
    const vendor = await startVendor(({ url }, response) => response.writeHead(307, { location: elsewhere.address + url }).end(), {
      type: 'apiKey',
      in: 'header',
      name: 'X-Api-Key',
    });
    await openDocument(page, vendor);
    await use({ ...vendor, elsewhere });
    vendor.server.close();
    elsewhere.server.close();
  },
});

async function openDocument(page: Page, vendor: VendorApi) {
  await embedAdmin(page, { openapiDocUrl: `${vendor.address}/openapi.json`, siteTitle: 'Vendor Admin' });
}

export async function enterKey(page: Page, scheme = 'basicAuth', field = 'Username') {
  await page.getByRole('banner').getByRole('button', { name: 'Server and credentials' }).click();
  await page.getByRole('form', { name: scheme }).getByLabel(field, { exact: true }).fill(apiKey);
  await page.getByRole('form', { name: scheme }).getByRole('button', { name: 'Save' }).click();
  await page.getByText('Entered', { exact: true }).waitFor();
  await page.getByRole('button', { name: 'Close' }).click();
}
