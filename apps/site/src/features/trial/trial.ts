import type { Adapter } from 'openapi-rest-admin';
import type { Dictionary } from '~/shared/lib/language';

export type TrialDocument = { url: string } | { text: string };

export interface Trial {
  title: string;
  document: TrialDocument;
  adapter?: Adapter;
  server?: string;
  isSimulated: boolean;
}

export type Explain = (problems: Dictionary['problems']) => string;

export class TrialProblem extends Error {
  constructor(
    readonly field: 'document' | 'adapter' | 'server' | 'link',
    readonly explain: Explain,
  ) {
    super(`The ${field} of this trial cannot be used.`);
    this.name = 'TrialProblem';
  }
}

const SECRET = /token|secret|passw|credential|signature|session|jwt|api[-_]?key|access[-_]?key|private[-_]?key|^(auth|authorization|key|sig|pwd)$/i;

const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);

export function readDocumentAddress(text: string): string {
  const url = readAddress(text, 'document');
  const secret = [...url.searchParams.keys(), ...new URLSearchParams(url.hash.slice(1)).keys()].find((name) => SECRET.test(name));
  if (secret) throw new TrialProblem('document', (t) => t.addressHasSecret(secret));
  url.hash = '';
  return url.href;
}

export function readServer(text: string): string {
  const url = readAddress(text, 'server');
  if (/[?#]/.test(url.href)) throw new TrialProblem('server', (t) => t.addressHasQuery);
  return url.href.replace(/\/$/, '');
}

function readAddress(text: string, field: 'document' | 'server'): URL {
  const address = text.trim();
  if (!/^https?:\/\/[^/?#]/i.test(address) || !URL.canParse(address)) throw new TrialProblem(field, (t) => t.addressInvalid);
  const url = new URL(address);
  if (url.username || url.password) throw new TrialProblem(field, (t) => t.addressHasPassword);
  return url;
}

export function readAdapter(text: string): Adapter | undefined {
  if (text.trim() === '') return undefined;
  let adapter: unknown;
  try {
    adapter = JSON.parse(text);
  } catch {
    throw new TrialProblem('adapter', (t) => t.adapterInvalid);
  }
  return checkAdapter(adapter);
}

function checkAdapter(adapter: unknown): Adapter {
  if (!isObject(adapter)) throw new TrialProblem('adapter', (t) => t.adapterInvalid);
  const secret = queryNamesOf(adapter).find((name) => SECRET.test(name));
  if (secret) throw new TrialProblem('adapter', (t) => t.adapterHasSecret(secret));
  return adapter as unknown as Adapter;
}

function queryNamesOf(node: unknown): string[] {
  if (Array.isArray(node)) return node.flatMap(queryNamesOf);
  if (!isObject(node)) return [];
  return Object.entries(node).flatMap(([name, value]) => (name === 'query' && isObject(value) ? Object.keys(value) : queryNamesOf(value)));
}

export function checkTrial(value: unknown): Trial {
  if (!isObject(value) || value.v !== 1 || typeof value.title !== 'string' || typeof value.isSimulated !== 'boolean') throw broken();
  const { title, isSimulated, document, adapter, server } = value;
  if (typeof server !== 'string' && (server !== undefined || !isSimulated)) throw broken();
  return {
    title,
    document: checkDocument(document),
    ...(adapter !== undefined && { adapter: checkAdapter(adapter) }),
    ...(server !== undefined && { server: readServer(server) }),
    isSimulated,
  };
}

function checkDocument(document: unknown): TrialDocument {
  if (isObject(document) && typeof document.url === 'string') return { url: readDocumentAddress(document.url) };
  if (isObject(document) && typeof document.text === 'string') return { text: document.text };
  throw broken();
}

export const broken = () => new TrialProblem('link', () => '');
