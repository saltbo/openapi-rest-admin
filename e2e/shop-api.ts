import type { Page, Route } from '@playwright/test';

type Raw = Record<string, any>;

export const shop = 'https://shop.example.test';
const headers = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' };

const text = { type: 'string' };
const status = { type: 'string', enum: ['open', 'paid', 'cancelled'] };
const order = {
  type: 'object',
  properties: {
    id: { type: 'integer', readOnly: true },
    reference: text,
    status: { ...status, readOnly: true },
    note: { type: 'string', nullable: true },
    placedAt: { type: 'string', format: 'date-time', readOnly: true },
    shipping: { type: 'object', properties: { street: text, city: text } },
    lines: { type: 'array', items: { type: 'object', properties: { product: text, quantity: { type: 'integer' } } } },
  },
};
const draft = { ...order, required: ['reference'], properties: { ...order.properties, reference: { type: 'string', minLength: 3 } } };
const customer = { type: 'object', properties: { id: { type: 'integer', readOnly: true }, name: text, email: { type: 'string', format: 'email' } } };
const country = { type: 'object', properties: { code: text, name: text } };
const issue = { type: 'object', properties: { id: { type: 'integer' }, title: text } };

const json = (schema: object) => ({ content: { 'application/json': { schema } } });
const answers = (schema: object) => ({ responses: { 200: { description: 'OK', ...json(schema) } } });
const pageOf = (items: object) => answers({ type: 'object', properties: { data: { type: 'array', items }, total: { type: 'integer' } } });
const query = (name: string, schema: object) => ({ name, in: 'query', schema });
const inPath = (...names: string[]) => names.map((name) => ({ name, in: 'path', required: true, schema: text }));
const done = { responses: { 204: { description: 'Done' } } };
const paging = [query('page', { type: 'integer' }), query('per_page', { type: 'integer', maximum: 50 })];

export const shopDocument = {
  openapi: '3.0.3',
  info: { title: 'Shop', version: '2.1' },
  servers: [{ url: shop }],
  paths: {
    '/orders': {
      get: {
        tags: ['Sales'],
        parameters: [...paging, query('q', text), query('status', status), query('sort', { type: 'string', enum: ['reference', '-reference', 'placedAt', '-placedAt'] })],
        ...pageOf(order),
      },
      post: { tags: ['Sales'], requestBody: json(draft), ...answers(order) },
    },
    '/orders/{id}': {
      parameters: inPath('id'),
      get: { tags: ['Sales'], ...answers(order) },
      patch: { tags: ['Sales'], requestBody: json(order), ...answers(order) },
      delete: { tags: ['Sales'], ...done },
    },
    '/orders/{id}/cancel': { post: { tags: ['Sales'], parameters: inPath('id'), summary: 'Cancel order', ...answers(order) } },
    '/customers': { get: { tags: ['Sales'], parameters: paging, ...pageOf(customer) } },
    '/customers/{id}': { get: { tags: ['Sales'], parameters: inPath('id'), ...answers(customer) } },
    '/customers/{id}/orders': { get: { tags: ['Sales'], parameters: inPath('id'), ...pageOf(order) } },
    '/countries': { get: { tags: ['Reference'], ...pageOf(country) } },
    '/repos/{owner}/{repo}/issues': { get: { tags: ['Support'], parameters: inPath('owner', 'repo'), ...pageOf(issue) } },
  },
};

const adapter = { version: 1, resources: { '/orders': { actions: { cancel: { operation: 'POST /orders/{id}/cancel' } } } } };

export interface Shop {
  orders: Raw[];
  received: { method: string; url: string; body: unknown }[];
}

export async function useShop(page: Page, config: object = {}): Promise<Shop> {
  const orders: Raw[] = Array.from({ length: 23 }, (_, index) => ({
    id: index + 1,
    reference: `ORD-${String(index + 1).padStart(3, '0')}`,
    status: index % 3 === 0 ? 'paid' : 'open',
    note: null,
    placedAt: new Date(Date.UTC(2026, 10, index + 1, 9)).toISOString(),
    shipping: { street: `${index + 1} Harbour Road`, city: 'Bergen' },
    lines: [
      { product: 'Lamp', quantity: 1 },
      { product: 'Desk', quantity: 2 },
    ],
  }));
  const served: Shop = { orders, received: [] };
  await page.route('**/config.json', (route) =>
    route.fulfill({ json: { openapiDocUrl: `${shop}/openapi.json`, siteTitle: 'Shop Admin', adapter, ...config } }),
  );
  await page.route(`${shop}/**`, (route) => answer(route, served));
  return served;
}

function answer(route: Route, { orders, received }: Shop) {
  const request = route.request();
  const url = new URL(request.url());
  const method = request.method();
  const respond = (value: unknown, code = 200) => route.fulfill({ status: code, headers, json: value });
  if (method === 'OPTIONS') return route.fulfill({ status: 204, headers });
  if (url.pathname === '/openapi.json') return respond(shopDocument);

  received.push({ method, url: url.pathname + url.search, body: request.postData() ? request.postDataJSON() : null });
  const [, collection, id, child] = url.pathname.split('/');
  if (collection === 'countries') return respond({ data: [{ code: 'NO', name: 'Norway' }], total: 1 });
  if (collection === 'repos') return respond({ data: [{ id: 1, title: `First issue of ${id}/${child}` }], total: 1 });
  if (collection === 'customers' || collection.startsWith('zones_')) {
    const ada = { id: 1, name: 'Ada Lovelace', email: 'ada@example.com' };
    if (child === 'orders') return respond({ data: orders.slice(0, 2), total: 2 });
    return respond(id && !child ? ada : { data: [ada], total: 1 });
  }
  if (!id && method === 'GET') return respond(listOrders(orders, url.searchParams));
  if (!id) {
    const body: Raw = request.postDataJSON();
    if (orders.some(({ reference }) => reference === body.reference)) {
      return respond({ message: 'The order is not valid', errors: [{ field: 'reference', message: 'is already in use' }] }, 422);
    }
    const created = { id: orders.length + 1, status: 'open', placedAt: '2026-12-01T09:00:00Z', ...body };
    orders.push(created);
    return respond(created, 201);
  }
  const place = orders.findIndex((candidate) => String(candidate.id) === id);
  if (place < 0) return respond({ message: `There is no order ${id}` }, 404);
  if (child === 'cancel') return respond(Object.assign(orders[place], { status: 'cancelled' }));
  if (method === 'PATCH') return respond(Object.assign(orders[place], request.postDataJSON()));
  if (method === 'DELETE') {
    orders.splice(place, 1);
    return route.fulfill({ status: 204, headers });
  }
  return respond(orders[place]);
}

function listOrders(orders: Raw[], search: URLSearchParams) {
  const [wanted, status, sort] = ['q', 'status', 'sort'].map((name) => search.get(name));
  const page = Number(search.get('page') ?? 1);
  const size = Number(search.get('per_page') ?? 10);
  const found = orders.filter((candidate) => (!wanted || candidate.reference.includes(wanted)) && (!status || candidate.status === status));
  if (sort) {
    const field = sort.replace('-', '');
    found.sort((a, b) => String(a[field]).localeCompare(String(b[field])) * (sort.startsWith('-') ? -1 : 1));
  }
  return { data: found.slice((page - 1) * size, page * size), total: found.length };
}
