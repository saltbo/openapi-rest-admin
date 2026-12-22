import { serveStatic } from '@hono/node-server/serve-static';
import { type Context, Hono } from 'hono';
import { compress } from 'hono/compress';
import { requestId } from 'hono/request-id';
import type { ConsoleConfig } from 'openapi-rest-admin';
import type { Exchange } from './exchange';
import { createForwarder } from './forwarder';
import { problem } from './problem';
import { securityPolicyOf } from './securityPolicy';

export interface Surroundings {
  config: ConsoleConfig;
  pageRoot: string;
  filesRoot?: string;
  exchange: Exchange;
  record: (event: object) => void;
}

export function createApp({ config, pageRoot, filesRoot, exchange, record }: Surroundings): Hono {
  const app = new Hono();
  const forward = createForwarder(config.services, exchange);
  const known = new Set(config.services.map(({ id }) => id));
  const policy = securityPolicyOf(config);

  app.get('/health', (c) => c.json({ status: 'ok' }));

  app.use(requestId({ generator: () => crypto.randomUUID(), headerName: 'request-id', limitLength: 0 }));
  app.use(async (c, next) => {
    const started = performance.now();
    await next();
    const headers = c.res.headers;
    if (!headers.has('content-security-policy')) headers.set('content-security-policy', policy);
    headers.set('x-content-type-options', 'nosniff');
    headers.set('referrer-policy', 'no-referrer');
    headers.set('cross-origin-opener-policy', 'same-origin');
    headers.set('cross-origin-resource-policy', 'same-origin');
    record({ event: 'request', requestId: c.get('requestId'), route: routeOf(c), method: c.req.method, status: c.res.status, ms: Math.round(performance.now() - started) });
  });
  app.use(compress());

  app.get('/config.json', (c) => c.json(config, 200, { 'cache-control': 'no-cache' }));
  app.all('/forward/:service', (c) => forward(c.req.param('service'), c.req.raw));
  if (filesRoot) app.get('/files/*', serveStatic({ root: filesRoot, rewriteRequestPath: (path) => path.slice('/files'.length) }));
  app.get('/assets/*', serveStatic({ root: pageRoot, onFound: (_, c) => c.header('cache-control', 'public, max-age=31536000, immutable') }));
  app.on('GET', ['/files/*', '/assets/*', '/forward/*'], () => problem(404, 'There is nothing at this address.'));
  app.get('/favicon.ico', serveStatic({ root: pageRoot }));
  app.get('*', serveStatic({ root: pageRoot, path: 'index.html', onFound: (_, c) => c.header('cache-control', 'no-cache') }));
  app.notFound(() => problem(404, 'There is nothing at this address.'));
  app.onError((error, c) => {
    record({ event: 'failure', requestId: c.get('requestId'), kind: error.name });
    return problem(500, 'The console could not answer.');
  });
  return app;

  function routeOf(c: Context): object | string {
    const [, first, second] = c.req.path.split('/');
    if (first === 'forward') return { forward: known.has(second) ? second : null };
    return ['assets', 'files', 'config.json', 'favicon.ico'].includes(first) ? first : 'page';
  }
}
