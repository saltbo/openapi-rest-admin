import { type Adapter, type Api, readApi } from 'openapi-rest-admin';
import { type TrialDocument, TrialProblem } from './trial';

export interface OpenedDocument {
  document: TrialDocument;
  adapter?: Adapter;
  api: Api;
}

export async function loadDocument(document: TrialDocument): Promise<string> {
  if ('text' in document) return document.text;
  let response: Response;
  try {
    response = await fetch(document.url, { credentials: 'omit' });
  } catch {
    throw new TrialProblem('document', (t) => t.unreachable);
  }
  if (!response.ok) throw new TrialProblem('document', (t) => t.refused(response.status));
  return response.text();
}

export async function openDocument(document: TrialDocument, adapter: Adapter | undefined): Promise<Api> {
  const text = await loadDocument(document);
  return readApi('url' in document ? document.url : `${location.origin}/`, { adapter, fetch: async () => new Response(text) });
}
