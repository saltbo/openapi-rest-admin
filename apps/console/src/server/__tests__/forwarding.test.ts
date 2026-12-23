import { gzipSync } from 'node:zlib';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { send, startConsole, startService, stopAll } from './kit';

afterEach(async () => {
  await stopAll();
  vi.restoreAllMocks();
});

const to = (address: string, headers: Record<string, string> = {}) => ({ 'forward-to': address, ...headers });

async function forwardedApi(answer?: Parameters<typeof startService>[0], path = '/api/v1') {
  const service = await startService(answer);
  const running = await startConsole([{ server: `${service.address}${path}`, forwarded: true }]);
  return { ...service, api: `${service.address}${path}`, events: running.events, home: running.address, forward: `${running.address}/forward/s1` };
}

describe('a forwarded request', () => {
  it('reaches the service as the admin wrote it, and its answer comes back', async () => {
    const { api, forward, received } = await forwardedApi((_, response) => response.writeHead(201, { 'content-type': 'application/json', link: '<?page=2>; rel="next"' }).end('{"id":1}'));

    const answer = await send(forward, {
      method: 'POST',
      headers: to(`${api}/parts?draft=a%2Fb&x=1`, { 'to-service-authorization': 'Bearer t', 'to-service-content-type': 'application/json' }),
      body: '{"name":"Bolt"}',
    });

    expect(received).toEqual([{ method: 'POST', url: '/api/v1/parts?draft=a%2Fb&x=1', body: '{"name":"Bolt"}', headers: expect.objectContaining({ authorization: 'Bearer t', 'content-type': 'application/json' }) }]);
    expect(answer).toMatchObject({ status: 201, body: '{"id":1}' });
    expect(answer.headers).toMatchObject({ 'from-service-status': '201', 'from-service-content-type': 'application/json', 'from-service-link': '<?page=2>; rel="next"' });
  });

  it.each(['PUT', 'PATCH', 'DELETE', 'HEAD', 'OPTIONS'])('keeps the method %s', async (method) => {
    const { api, forward, received } = await forwardedApi((_, response) => response.writeHead(204).end());

    expect((await send(forward, { method, headers: to(`${api}/parts/1`) })).status).toBe(204);
    expect(received.map((request) => request.method)).toEqual([method]);
  });

  it('brings back a refusal of the service as the service gave it', async () => {
    const { api, forward } = await forwardedApi((_, response) => response.writeHead(401, { 'www-authenticate': 'Basic realm="x"' }).end('no'));

    const { status, headers, body } = await send(forward, { headers: to(`${api}/parts`) });

    expect([status, body, headers['from-service-status']]).toEqual([401, 'no', '401']);
    expect(headers['www-authenticate']).toBeUndefined();
    expect(headers['from-service-www-authenticate']).toBe('Basic realm="x"');
  });

  it('brings back a compressed answer without unpacking it', async () => {
    const packed = gzipSync('[{"id":1}]');
    const { api, forward } = await forwardedApi((_, response) => response.writeHead(200, { 'content-encoding': 'gzip', 'content-length': packed.length }).end(packed));

    const response = await fetch(forward, { headers: to(`${api}/parts`) });

    expect(response.headers.get('content-encoding')).toBe('gzip');
    expect(await response.text()).toBe('[{"id":1}]');
  });

  it('is given up when the browser gives it up', async () => {
    let closed = () => {};
    const isClosed = new Promise<void>((resolve) => (closed = resolve));
    let arrived = () => {};
    const hasArrived = new Promise<void>((resolve) => (arrived = resolve));
    const { api, forward } = await forwardedApi((_, response) => {
      response.on('close', closed);
      arrived();
    });
    const leaving = new AbortController();
    const pending = fetch(forward, { headers: to(`${api}/parts`), signal: leaving.signal }).catch(() => 'gone');

    await hasArrived;
    leaving.abort();

    expect(await pending).toBe('gone');
    await isClosed;
  });

  it.each([
    ['another protocol', 'HTTP/1.1 101 Switching Protocols\r\nConnection: Upgrade\r\nUpgrade: websocket\r\n\r\n'],
    ['a status above all meanings', 'HTTP/1.1 600 X\r\nContent-Length: 0\r\n\r\n'],
    ['a status below all meanings', 'HTTP/1.1 099 X\r\nContent-Length: 0\r\n\r\n'],
    ['no HTTP', 'hello\r\n\r\n'],
    ['an end', ''],
  ])('fails with a reason when the service answers with %s', async (_, text) => {
    const { api, forward } = await forwardedApi((__, response) => response.socket!.end(text));

    const { status, headers } = await send(forward, { headers: to(`${api}/parts`) });

    expect([status, headers['content-type'], headers['x-content-type-options']]).toEqual([502, 'application/problem+json', 'nosniff']);
  });

  it('may read the document and the adapter wherever the configuration puts them, and may only read them', async () => {
    const files = await startService((_, response) => response.end('{}'));
    const api = await startService();
    const { address } = await startConsole([{ server: `${api.address}/v1`, openapiDocUrl: `${files.address}/docs/openapi.json?v=2`, adapter: `${files.address}/adapter.json`, forwarded: true }]);
    const ask = async (target: string, method = 'GET') => (await send(`${address}/forward/s1`, { method, headers: to(target) })).status;

    expect(await ask(`${files.address}/docs/openapi.json?v=2`)).toBe(200);
    expect(await ask(`${files.address}/adapter.json`)).toBe(200);
    expect(await ask(`${files.address}/docs/openapi.json?v=3`)).toBe(403);
    expect(await ask(`${files.address}/docs/openapi.json?v=2`, 'POST')).toBe(403);
    expect(await ask(`${files.address}/docs/`)).toBe(403);
    expect(files.received.map(({ url }) => url)).toEqual(['/docs/openapi.json?v=2', '/adapter.json']);
  });
});

describe('forwarding is off [spec: forwarding/off-until-asked-for]', () => {
  it.each([undefined, false])('when "forwarded" is %s', async (forwarded) => {
    const service = await startService();
    const { address } = await startConsole([{ server: service.address, ...(forwarded !== undefined && { forwarded }) }]);

    expect((await send(`${address}/forward/s1`, { headers: to(`${service.address}/parts`) })).status).toBe(404);
    expect(service.received).toEqual([]);
  });

  it.each(['nobody', '__proto__', 'constructor', 's1%2f..%2fs1'])('for the unknown name %s', async (name) => {
    const { home, api, received } = await forwardedApi();

    expect((await send(home, { path: `/forward/${name}`, headers: to(`${api}/parts`) })).status).toBe(404);
    expect(received).toEqual([]);
  });
});

describe('an address that is not configured is refused [spec: forwarding/only-configured-addresses]', () => {
  it('when it belongs to another service', async () => {
    const [first, second] = [await startService(), await startService()];
    const { address } = await startConsole([{ server: first.address, forwarded: true }, { server: second.address, forwarded: true }]);

    const { status, headers, body } = await send(`${address}/forward/s1`, { headers: to(`${second.address}/parts`, { 'to-service-x-key': 'secret' }) });

    expect(status).toBe(403);
    expect(headers['content-type']).toBe('application/problem+json');
    expect(JSON.parse(body).detail).toContain('Service 1');
    expect([...first.received, ...second.received]).toEqual([]);
  });

  const written: [string, (origin: string, other: string) => string][] = [
    ['another host', (_, other) => `${other}/api/v1/parts`],
    ['the address of cloud metadata', () => 'http://169.254.169.254/latest/meta-data/'],
    ['another name of the same machine', (origin) => `${origin.replace('127.0.0.1', 'localhost')}/api/v1/parts`],
    ['another scheme', (origin) => `${origin.replace('http:', 'https:')}/api/v1/parts`],
    ['a file', () => 'file:///etc/passwd'],
    ['a scheme that carries content', () => 'data:text/plain,x'],
    ['the service as a user name', (origin, other) => `${origin}@${other.slice(7)}/api/v1/parts`],
    ['a user name before the service', (origin) => `${origin.replace('http://', 'http://ada:pw@')}/api/v1/parts`],
    ['a host that starts like the service', (origin) => `${origin}.example.invalid/api/v1/parts`],
    ['a port that starts like that of the service', (origin) => `${origin}0/api/v1/parts`],
    ['a backslash before another host', (origin, other) => `${origin}\\@${other.slice(7)}/api/v1/parts`],
    ['an address without a scheme', (origin) => `${origin.slice(5)}/api/v1/parts`],
    ['a bare path', () => '/api/v1/parts'],
    ['a path beside that of the service', (origin) => `${origin}/admin`],
    ['a path that starts like that of the service', (origin) => `${origin}/api/v10/parts`],
    ['dots that lead out', (origin) => `${origin}/api/v1/../../admin`],
    ['encoded dots that lead out', (origin) => `${origin}/api/v1/%2e%2e/%2E%2E/admin`],
    ['dots behind encoded slashes', (origin) => `${origin}/api/v1/..%2f..%2fadmin`],
    ['dots behind encoded backslashes', (origin) => `${origin}/api/v1/..%5c..%5cadmin`],
    ['dots encoded twice', (origin) => `${origin}/api/v1/%252e%252e/admin`],
    ['dots encoded many times', (origin) => `${origin}/api/v1/%2525252525252e%2525252525252e/admin`],
    ['dots with a parameter', (origin) => `${origin}/api/v1/..;/admin`],
    ['dots with an encoded parameter', (origin) => `${origin}/api/v1/..%3b/admin`],
    ['backslashes that lead out', (origin) => `${origin}/api/v1/..\\..\\admin`],
  ];

  it.each(written)('when it is %s', async (_, write) => {
    const other = await startService();
    const { address, forward, received } = await forwardedApi();

    expect((await send(forward, { headers: to(write(address, other.address)) })).status).toBe(403);
    expect([...received, ...other.received]).toEqual([]);
  });

  it('and a second address in the header changes nothing about where it goes', async () => {
    const { api, forward, received } = await forwardedApi();
    const elsewhere = await startService();

    await fetch(forward, { headers: [['forward-to', `${api}/parts`], ['forward-to', elsewhere.address]] });
    const { status } = await fetch(forward, { headers: [['forward-to', elsewhere.address], ['forward-to', `${api}/parts`]] });

    expect(status).toBe(403);
    expect(received.filter(({ url }) => !url.startsWith('/api/v1/'))).toEqual([]);
    expect(elsewhere.received).toEqual([]);
  });

  it('and the host cannot be changed on the way', async () => {
    const { api, forward, received } = await forwardedApi();

    for (const name of ['', 'host', 'connection', 'transfer-encoding', 'upgrade', 'forwarded', 'x-forwarded-for', 'x-forwarded-host', 'x-real-ip', 'via', 'proxy-authorization', 'content-length', 'te', 'expect']) {
      expect((await send(forward, { headers: to(`${api}/parts`, { [`to-service-${name}`]: '1' }) })).status, name).toBe(400);
    }
    expect(received).toEqual([]);
  });

  it('and other methods are not forwarded', async () => {
    const { api, forward, received } = await forwardedApi();

    expect((await send(forward, { method: 'PROPFIND', headers: to(`${api}/parts`) })).status).toBe(405);
    expect(received).toEqual([]);
  });
});

describe('a redirect', () => {
  it.each([301, 302, 303, 307, 308])('with status %i is not followed [spec: forwarding/redirect-not-followed]', async (status) => {
    const elsewhere = await startService();
    const { api, forward, received } = await forwardedApi((_, response) => response.writeHead(status, { location: `${elsewhere.address}/collect?key=secret` }).end());

    const answer = await send(forward, { headers: to(`${api}/parts`, { 'to-service-authorization': 'Bearer t' }) });

    expect(answer.status).toBe(502);
    expect(answer.headers.location).toBeUndefined();
    expect(JSON.parse(answer.body).detail).toContain('redirected the request');
    expect(answer.body).not.toContain('secret');
    expect(received).toHaveLength(1);
    expect(elsewhere.received).toEqual([]);
  });
});

it('what the browser holds for the console does not reach the service [spec: forwarding/nothing-of-the-console-passed-on]', async () => {
  const { api, forward, received } = await forwardedApi();

  await send(forward, {
    headers: to(`${api}/parts`, {
      cookie: 'console=1',
      authorization: 'Basic Y29uc29sZTpwdw==',
      'cf-access-jwt-assertion': 'console-session',
      'x-forwarded-for': '10.0.0.1',
      origin: 'https://console.example.com',
      referer: 'https://console.example.com/s/s1',
      'user-agent': 'Browser',
      'to-service-x-key': 'k',
    }),
  });

  expect(received).toHaveLength(1);
  expect(Object.keys(received[0].headers).sort()).toEqual(['connection', 'host', 'user-agent', 'x-key']);
  expect(received[0].headers['user-agent']).toBe('openapi-rest-admin');
  expect(received[0].headers.host).toBe(new URL(api).host);
});

it.each([
  [{}, 'openapi-rest-admin'],
  [{ 'to-service-user-agent': 'Acme' }, 'Acme'],
])('a request says who sends it, given %j [spec: forwarding/says-who-sends-it]', async (given, expected) => {
  const { api, forward, received } = await forwardedApi();

  await send(forward, { headers: to(`${api}/parts`, given) });

  expect(received[0].headers['user-agent']).toBe(expected);
});

describe('a page of another site is refused [spec: forwarding/pages-of-other-sites-refused]', () => {
  it.each(['application/x-www-form-urlencoded', 'text/plain', 'multipart/form-data; boundary=x'])('when it sends %s', async (type) => {
    const { forward, received } = await forwardedApi();

    const { status, headers } = await send(forward, { method: 'POST', headers: { 'content-type': type, origin: 'https://evil.example.com', cookie: 'console=1' }, body: 'a=1' });

    expect(status).toBe(403);
    expect(headers['access-control-allow-origin']).toBeUndefined();
    expect(received).toEqual([]);
  });

  it('when it asks whether it may send the headers', async () => {
    const { forward, received } = await forwardedApi();

    const { status, headers } = await send(forward, {
      method: 'OPTIONS',
      headers: { origin: 'https://evil.example.com', 'access-control-request-method': 'GET', 'access-control-request-headers': 'forward-to' },
    });

    expect(status).toBe(403);
    expect(Object.keys(headers).filter((name) => name.startsWith('access-control'))).toEqual([]);
    expect(received).toEqual([]);
  });
});

it('an answer cannot act as a page of the console [spec: forwarding/answer-cannot-act-as-the-console]', async () => {
  const { api, forward } = await forwardedApi((_, response) =>
    response
      .writeHead(200, {
        'content-type': 'text/html',
        'set-cookie': 'console=stolen',
        'content-security-policy': 'default-src *',
        'access-control-allow-origin': '*',
        'clear-site-data': '"*"',
        'service-worker-allowed': '/',
        refresh: '0;url=https://evil.example.com',
        'from-service-status': '299',
      })
      .end('<script>alert(1)</script>'),
  );

  const { headers } = await send(forward, { headers: to(`${api}/page`) });

  expect(headers).toMatchObject({
    'content-type': 'application/octet-stream',
    'content-disposition': 'attachment',
    'content-security-policy': "default-src 'none'; frame-ancestors 'none'; sandbox",
    'x-content-type-options': 'nosniff',
    'cache-control': 'no-store, no-transform',
    'from-service-status': '200',
    'from-service-content-type': 'text/html',
  });
  for (const name of ['set-cookie', 'from-service-set-cookie', 'access-control-allow-origin', 'clear-site-data', 'service-worker-allowed', 'refresh']) expect(headers[name], name).toBeUndefined();
});

describe('credentials are not recorded [spec: forwarding/credentials-not-recorded]', () => {
  const carrying = (target: string) => ({ method: 'POST', headers: to(`${target}/parts?key=secret-1`, { 'to-service-authorization': 'Bearer secret-2' }), body: 'secret-3' });

  it('whether a request is forwarded, refused, or fails', async () => {
    const written = (['log', 'info', 'warn', 'error', 'debug'] as const).map((method) => vi.spyOn(console, method).mockImplementation(() => undefined));
    const { api, forward, events, home } = await forwardedApi();
    const gone = await startConsole([{ server: 'http://127.0.0.1:1', forwarded: true }]);

    const answers = [await send(forward, carrying(api)), await send(forward, carrying('http://169.254.169.254')), await send(`${home}/forward/secret-4?key=secret-5`, carrying(api)), await send(`${gone.address}/forward/s1`, carrying('http://127.0.0.1:1'))];

    expect(answers.map(({ status }) => status)).toEqual([200, 403, 404, 502]);
    expect(events).toHaveLength(3);
    expect(gone.events).toHaveLength(1);
    const record = JSON.stringify([events, gone.events, answers.slice(1), written.flatMap(({ mock }) => mock.calls)]);
    expect(record).not.toContain('secret');
    expect(events[0]).toEqual({ event: 'request', requestId: expect.any(String), route: { forward: 's1' }, method: 'POST', status: 200, ms: expect.any(Number) });
  });
});
