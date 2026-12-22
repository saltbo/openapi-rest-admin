import type { SecurityScheme } from '../openapi';

export type Credential = { value: string } | { username: string; password: string };

export interface SessionSource {
  tokenFor(origin: string): string | undefined;
  onSignedOut?(listener: () => void): void;
}

type Holding = 'entered' | 'session' | 'browser';

const encodeBasic = (username: string, password: string) =>
  btoa(String.fromCharCode(...new TextEncoder().encode(`${username}:${password}`)));

export class CredentialStore {
  readonly #entered = new Map<string, Map<string, Credential>>();

  enter(origin: string, scheme: string, credential: Credential): void {
    const held = this.#entered.get(origin) ?? new Map<string, Credential>();
    this.#entered.set(origin, held.set(scheme, credential));
  }

  forget(origin: string, scheme: string): void {
    this.#entered.get(origin)?.delete(scheme);
  }

  isEntered(origin: string, scheme: string): boolean {
    return this.#entered.get(origin)?.has(scheme) ?? false;
  }

  read(origin: string, scheme: string): Credential | undefined {
    return this.#entered.get(origin)?.get(scheme);
  }
}

export interface Attachment {
  headers: Record<string, string>;
  query: Record<string, string>;
  usesCookie: boolean;
}

export function attachCredentials(
  origin: string,
  security: string[][] | undefined,
  schemes: Record<string, SecurityScheme>,
  store: CredentialStore,
  session: SessionSource,
): Attachment {
  const attachment: Attachment = { headers: {}, query: {}, usesCookie: false };
  const token = session.tokenFor(origin);
  if (!security && Object.keys(schemes).length === 0) {
    if (token) attachment.headers.Authorization = `Bearer ${token}`;
    return attachment;
  }

  const holdingOf = (name: string): Holding | undefined => {
    if (store.isEntered(origin, name)) return 'entered';
    const scheme = schemes[name];
    if (token && (scheme?.type === 'bearer' || scheme?.type === 'oauth')) return 'session';
    return scheme?.type === 'apiKey' && scheme.in === 'cookie' ? 'browser' : undefined;
  };
  const alternatives = (security ?? Object.keys(schemes).map((name) => [name])).filter((names) => names.length > 0);
  const allowed: Holding[][] = [['entered'], ['entered', 'session'], ['entered', 'session', 'browser']];
  const chosen = allowed
    .map((holdings) => alternatives.find((names) => names.every((name) => holdings.includes(holdingOf(name)!))))
    .find(Boolean);

  for (const name of chosen ?? []) {
    const credential = store.read(origin, name) ?? { value: token! };
    attach(attachment, schemes[name], credential);
  }
  return attachment;
}

function attach(attachment: Attachment, scheme: SecurityScheme, credential: Credential): void {
  if (scheme.type === 'apiKey' && scheme.in === 'cookie') attachment.usesCookie = true;
  else if ('username' in credential) attachment.headers.Authorization = `Basic ${encodeBasic(credential.username, credential.password)}`;
  else if (scheme.type !== 'apiKey') attachment.headers.Authorization = `Bearer ${credential.value}`;
  else if (scheme.in === 'header') attachment.headers[scheme.parameter] = credential.value;
  else attachment.query[scheme.parameter] = credential.value;
}
