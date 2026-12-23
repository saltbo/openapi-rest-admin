import { type ConsoleService, isServiceAddress } from 'openapi-rest-admin';
import type { Exchange } from './exchange';
import { problem } from './problem';

const TARGET = 'forward-to';
const TO_SERVICE = 'to-service-';
const FROM_SERVICE = 'from-service-';
const METHODS = ['GET', 'HEAD', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS', 'QUERY'];
const CONNECTION_HEADERS = [
  'connection',
  'content-length',
  'expect',
  'host',
  'http2-settings',
  'keep-alive',
  'te',
  'trailer',
  'transfer-encoding',
  'upgrade',
];
const PROXY_HEADERS = /^(proxy-.*|forwarded|x-forwarded-.*|x-real-ip|via)$/;
const NOT_RETURNED = [...CONNECTION_HEADERS, 'content-encoding', 'set-cookie', 'status'];
const USER_AGENT = 'openapi-rest-admin';
const WITHOUT_BODY = [204, 205, 304];

const INERT = {
  'cache-control': 'no-store, no-transform',
  'content-disposition': 'attachment',
  'content-security-policy': "default-src 'none'; frame-ancestors 'none'; sandbox",
  'content-type': 'application/octet-stream',
};

export type Forwarder = (id: string, request: Request) => Promise<Response>;

export function createForwarder(services: ConsoleService[], exchange: Exchange): Forwarder {
  const forwarded = new Map(services.filter((service) => service.forwarded).map((service) => [service.id, service]));

  return async (id, request) => {
    const service = forwarded.get(id);
    if (!service) return problem(404, 'Nothing is forwarded here. A service is forwarded when its configuration says so.');
    if (!METHODS.includes(request.method)) return problem(405, `Requests with the method ${request.method} are not forwarded.`);
    const address = request.headers.get(TARGET);
    if (!address) return problem(403, 'Only the pages of this console can have requests forwarded.');
    if (!isConfigured(service, request.method, address)) {
      return problem(403, `The address is not one that the configuration gives for ${service.name}, so the request was not forwarded.`);
    }
    const names = [...request.headers.keys()].filter((name) => name.startsWith(TO_SERVICE)).map((name) => name.slice(TO_SERVICE.length));
    const refused = names.find((name) => name === '' || CONNECTION_HEADERS.includes(name) || PROXY_HEADERS.test(name));
    if (refused !== undefined) return problem(400, `The header ${TO_SERVICE}${refused} is not forwarded.`);
    const headers = new Headers({ 'user-agent': USER_AGENT });
    for (const name of names) headers.set(name, request.headers.get(TO_SERVICE + name)!);
    for (const name of ['accept-encoding', 'content-length']) {
      const value = request.headers.get(name);
      if (value) headers.set(name, value);
    }

    const target = new URL(address);
    try {
      const answer = await exchange(target, { method: request.method, headers, body: request.body, signal: request.signal });
      const { status } = answer;
      if (status < 200 || status > 599) {
        answer.discard();
        return problem(502, `${service.name} answered with the status ${status}, which has no meaning.`);
      }
      if (status >= 300 && status < 400 && status !== 304) {
        answer.discard();
        return problem(502, `${service.name} redirected the request. Redirects are not followed: the configuration has to give the final address.`);
      }
      if (WITHOUT_BODY.includes(status)) answer.discard();
      return new Response(WITHOUT_BODY.includes(status) ? null : answer.body, { status, headers: headersFrom(answer.headers, status) });
    } catch (error) {
      return problem(502, `The console could not reach ${service.name} at ${target.origin} (${reasonOf(error)}).`);
    }
  };
}

function isConfigured(service: ConsoleService, method: string, address: string): boolean {
  return isServiceAddress(service, address) || (method === 'GET' && [service.openapiDocUrl, service.adapter].some((file) => isSame(file, address)));
}

function isSame(file: unknown, address: string): boolean {
  return typeof file === 'string' && URL.canParse(file) && URL.canParse(address) && new URL(file).href === new URL(address).href;
}

function headersFrom(given: Headers, status: number): Headers {
  const headers = new Headers({ ...INERT, [`${FROM_SERVICE}status`]: String(status) });
  given.forEach((value, name) => {
    if (!NOT_RETURNED.includes(name)) headers.set(FROM_SERVICE + name, value);
  });
  for (const name of ['content-encoding', 'content-length']) {
    const value = given.get(name);
    if (value) headers.set(name, value);
  }
  return headers;
}

function reasonOf(error: unknown): string {
  const { code } = error as { code?: unknown };
  return typeof code === 'string' ? code : 'the connection failed';
}
