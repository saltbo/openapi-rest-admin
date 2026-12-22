import type { RequestHooks } from '../../../../../adapter.d.ts';
import { type ApiDescription, describeApi, readDocumentObject } from '../../openapi';
import { resourceAt } from '../../openapi/__tests__/sampleApi';
import { ApiClient, ApiConnection } from '..';

type Raw = Record<string, any>;

export interface SentRequest extends Pick<Request, 'url' | 'method' | 'redirect' | 'credentials'> {
  headers: Record<string, string>;
  body?: string | FormData;
  parts?: string;
}

async function record(request: Request): Promise<SentRequest> {
  const { url, method, redirect, credentials } = request;
  const headers = Object.fromEntries(request.headers);
  const isForm = headers['content-type']?.startsWith('multipart/form-data');
  if (!request.body) return { url, method, redirect, credentials, headers };
  const text = await request.clone().text();
  return { url, method, redirect, credentials, headers, ...(isForm ? { body: await request.formData(), parts: text } : { body: text }) };
}

export const HOME = 'https://api.example.com';

export const json = (body: unknown, init: ResponseInit = {}) =>
  new Response(JSON.stringify(body), { ...init, headers: { 'content-type': 'application/json', ...init.headers } });

export const describe = (document: Raw, adapter?: object): ApiDescription =>
  describeApi(readDocumentObject({ openapi: '3.1.0', info: { title: 'Sample', version: '1' }, servers: [{ url: HOME }], ...document }), null, adapter);

export function connect(api: ApiDescription, answers: (() => Response)[] = [], tokens: Record<string, string> = {}, hooks?: RequestHooks, server?: string) {
  const sent: SentRequest[] = [];
  const remaining = [...answers];
  const connection = new ApiConnection(api, { tokenFor: (origin) => tokens[origin] }, server);
  const client = new ApiClient(connection, async (request) => {
    sent.push(await record(request));
    return (remaining.shift() ?? (() => json([])))();
  }, hooks);
  return { api, connection, client, sent, resource: (id: string) => resourceAt(api, id) };
}
