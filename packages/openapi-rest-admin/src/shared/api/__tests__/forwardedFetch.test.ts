import { afterEach, expect, it, vi } from 'vitest';
import { forwardedFetch } from '../forwardedFetch';

const ENDPOINT = `${location.origin}/forward/stock`;
const SERVICE = 'https://stock.example.com/v1/parts?x=1';

function answerWith(answer: Response) {
  const send = vi.fn<typeof fetch>(async () => answer);
  vi.stubGlobal('fetch', send);
  return send;
}

afterEach(() => vi.unstubAllGlobals());

it('writes the request for the service into one for the console', async () => {
  const send = answerWith(new Response('[]', { status: 201, headers: { 'from-service-status': '201', 'from-service-link': '<?page=2>', 'content-type': 'application/octet-stream' } }));

  const response = await forwardedFetch(ENDPOINT)(SERVICE, { method: 'POST', headers: { authorization: 'Bearer t', 'content-type': 'application/json' }, body: '{}' });

  const [address, init] = send.mock.calls[0];
  expect(address).toBe(ENDPOINT);
  expect(init).toMatchObject({ method: 'POST', redirect: 'manual', cache: 'no-store' });
  expect(Object.fromEntries(init!.headers as Headers)).toEqual({ 'forward-to': SERVICE, 'to-service-authorization': 'Bearer t', 'to-service-content-type': 'application/json' });
  expect(new TextDecoder().decode(init!.body as ArrayBuffer)).toBe('{}');
  expect([response.status, await response.text(), Object.fromEntries(response.headers)]).toEqual([201, '[]', { link: '<?page=2>', status: '201' }]);
});

it('reads a file of the console without forwarding', async () => {
  const send = answerWith(new Response('{}'));
  await forwardedFetch(ENDPOINT)(`${location.origin}/files/stock.json`);
  expect((send.mock.calls[0][0] as Request).url).toBe(`${location.origin}/files/stock.json`);
});

it('keeps the reason that the console gives for not forwarding', async () => {
  answerWith(Response.json({ detail: 'why' }, { status: 403, headers: { 'content-type': 'application/problem+json' } }));
  const response = await forwardedFetch(ENDPOINT)(SERVICE);
  expect([response.status, await response.json()]).toEqual([403, { detail: 'why' }]);
});

it('does not take the page of a proxy in front of the console for an answer of the service', async () => {
  answerWith(new Response('<html>Sign in</html>', { status: 200, headers: { 'content-type': 'text/html' } }));
  const response = await forwardedFetch(ENDPOINT)(SERVICE);
  expect(response.status).toBe(502);
  expect((await response.json()).detail).toContain('did not forward');
});

it('a header of the service cannot replace the address', async () => {
  const send = answerWith(new Response('[]', { headers: { 'from-service-status': '200' } }));
  await forwardedFetch(ENDPOINT)(SERVICE, { headers: { 'Forward-To': 'https://evil.example.com', Address: 'x' } });
  expect(Object.fromEntries(send.mock.calls[0][1]!.headers as Headers)).toEqual({ 'forward-to': SERVICE, 'to-service-forward-to': 'https://evil.example.com', 'to-service-address': 'x' });
});
