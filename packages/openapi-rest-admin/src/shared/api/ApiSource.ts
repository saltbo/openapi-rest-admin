import type { Adapter, RequestHooks } from '../../../adapter.d.ts';
import { ApiClient, ApiConnection, type SessionSource } from './client';
import { OpenAPIDocumentParser } from './OpenAPIDocumentParser';

export interface ApiSource {
  openapiDocUrl: string;
  server?: string;
  fetch?: typeof fetch;
  adapter?: string | Adapter;
  hooks?: RequestHooks;
  asksForCredentials?: boolean;
}

export interface OpenedApi {
  parser: OpenAPIDocumentParser;
  connection: ApiConnection;
  client: ApiClient;
}

export async function openApi(source: ApiSource, session: SessionSource): Promise<OpenedApi> {
  const { openapiDocUrl, server, fetch: send = globalThis.fetch, adapter, hooks, asksForCredentials } = source;
  const request = (target: string | Request) => send.call(globalThis, target);
  const parser = new OpenAPIDocumentParser();
  await parser.parseDocument(openapiDocUrl, adapter, request);
  const connection = new ApiConnection(parser.getApi(), session, server, asksForCredentials);
  return { parser, connection, client: new ApiClient(connection, request, hooks) };
}
