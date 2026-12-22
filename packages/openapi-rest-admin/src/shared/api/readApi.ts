import type { Api, ReadApiOptions } from '../../../api.d.ts';
import { OpenAPIDocumentParser } from './OpenAPIDocumentParser';

export async function readApi(openapiDocUrl: string, options: ReadApiOptions = {}): Promise<Api> {
  const { adapter, fetch: send = globalThis.fetch } = options;
  const parser = new OpenAPIDocumentParser();
  await parser.parseDocument(openapiDocUrl, adapter, (url) => send.call(globalThis, url));
  return parser.getApi();
}
