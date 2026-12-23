import { noAnswerFrom } from './client';

const TARGET = 'forward-to';
const TO_SERVICE = 'to-service-';
const FROM_SERVICE = 'from-service-';
const WITHOUT_BODY = [204, 205, 304];

export function forwardedFetch(endpoint: string): typeof fetch {
  return async (target, init) => {
    const request = new Request(target, init);
    if (new URL(request.url).origin === new URL(endpoint).origin) return fetch(request);
    const headers = new Headers({ [TARGET]: request.url });
    request.headers.forEach((value, name) => headers.set(TO_SERVICE + name, value));
    const body = await request.arrayBuffer();
    const forward = fetch(endpoint, {
      method: request.method,
      headers,
      ...(body.byteLength > 0 && { body }),
      cache: 'no-store',
      redirect: 'manual',
      signal: request.signal,
    });
    return readForwarded(
      await forward.catch(() => {
        throw noAnswerFrom(new URL(endpoint).origin);
      }),
    );
  };
}

function readForwarded(response: Response): Response {
  const status = Number(response.headers.get(`${FROM_SERVICE}status`));
  if (status) {
    const headers = new Headers();
    response.headers.forEach((value, name) => {
      if (name.startsWith(FROM_SERVICE)) headers.set(name.slice(FROM_SERVICE.length), value);
    });
    return new Response(WITHOUT_BODY.includes(status) ? null : response.body, { status, statusText: response.statusText, headers });
  }
  if (/^application\/problem\+json/.test(response.headers.get('content-type') ?? '')) return response;
  const detail = `The server of the console did not forward the request. It answered ${response.status || 'with a redirect'}.`;
  return Response.json({ detail }, { status: 502, statusText: 'Not forwarded' });
}
