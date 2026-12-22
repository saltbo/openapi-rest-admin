import { type ApiModel, type ApiOperation, type ApiServer, fillServer, type SecurityScheme } from '../openapi';
import { ApiError } from './ApiError';
import { type Attachment, attachCredentials, type Credential, CredentialStore, type SessionSource } from './credentials';
import { isWithin } from './isWithin';
import type { Values } from './serialize';

export interface ServerSelection {
  url: string;
  variables: Record<string, string>;
}

export type ConnectedApi = Pick<ApiModel, 'serverChoices' | 'securitySchemes' | 'operations'>;

export class ApiConnection {
  version = 0;
  private selection: ServerSelection;
  private readonly listeners = new Set<() => void>();
  readonly #credentials = new CredentialStore();
  readonly #parameters = new Map<string, Values>();

  constructor(
    private readonly api: ConnectedApi,
    private readonly session: SessionSource,
    private readonly configuredServer?: string,
    readonly asksForCredentials = true,
  ) {
    if (this.servers.length === 0) throw new Error('No servers defined in OpenAPI document');
    this.selection = { url: this.servers[0].url, variables: {} };
    session.onSignedOut?.(() => this.changed());
  }

  get servers(): ApiServer[] {
    return this.configuredServer ? [{ url: this.configuredServer, variables: {} }] : this.api.serverChoices;
  }

  get securitySchemes(): Record<string, SecurityScheme> {
    return this.api.securitySchemes;
  }

  get selected(): ServerSelection {
    return this.selection;
  }

  get origin(): string | undefined {
    const url = this.fill(this.selectedServer);
    return isComplete(url) ? originOf(url) : undefined;
  }

  get origins(): string[] {
    if (this.configuredServer) return [originOf(this.configuredServer)];
    const servers = [this.selectedServer, ...this.api.operations.flatMap((operation) => (operation.servers ? [this.serverOf(operation)] : []))];
    return [...new Set(servers.map((server) => this.fill(server)).filter(isComplete).map(originOf))];
  }

  selectServer(selection: ServerSelection): void {
    const server = this.servers.find((candidate) => candidate.url === selection.url);
    if (!server) throw new Error(`The document has no server ${selection.url}`);
    originOf(fillServer(server, selection.variables));
    this.selection = selection;
    this.changed();
  }

  baseUrlOf(operation: ApiOperation): string {
    const url = this.fill(this.serverOf(operation));
    originOf(url);
    this.requireOwnAddress(url);
    return url;
  }

  shownBaseUrlOf(operation: ApiOperation): string {
    return this.fill(this.serverOf(operation));
  }

  requireOwnAddress(url: string): void {
    if (!this.configuredServer || isWithin(url, this.configuredServer)) return;
    const about = addressWithoutQuery(url);
    throw new ApiError(`${about} is not at ${this.configuredServer}, the address configured for this service, so nothing was sent.`, {
      kind: 'address-elsewhere',
      about,
    });
  }

  enterCredential(origin: string, scheme: string, credential: Credential): void {
    this.#credentials.enter(origin, scheme, credential);
    this.changed();
  }

  forgetCredential(origin: string, scheme: string): void {
    this.#credentials.forget(origin, scheme);
    this.changed();
  }

  hasCredential(origin: string, scheme: string): boolean {
    return this.#credentials.isEntered(origin, scheme);
  }

  hasSession(origin: string): boolean {
    return this.session.tokenFor(origin) !== undefined;
  }

  attachCredentials(operation: ApiOperation, origin: string): Attachment {
    return attachCredentials(origin, operation.security, this.securitySchemes, this.#credentials, this.session);
  }

  giveParameters(operation: ApiOperation, values: Values): void {
    this.#parameters.set(this.parameterKeyOf(operation), values);
  }

  parametersOf(operation: ApiOperation): Values {
    return this.#parameters.get(this.parameterKeyOf(operation)) ?? {};
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  };

  changed(): void {
    this.version += 1;
    for (const listener of this.listeners) listener();
  }

  private parameterKeyOf(operation: ApiOperation): string {
    const url = this.fill(this.serverOf(operation));
    return `${isComplete(url) ? originOf(url) : url} ${operation.method} ${operation.path}`;
  }

  private get selectedServer(): ApiServer {
    return this.servers.find((server) => server.url === this.selection.url)!;
  }

  private serverOf(operation: ApiOperation): ApiServer {
    if (!operation.servers || this.isReplaced(operation.servers)) return this.selectedServer;
    return operation.servers.find((server) => server.url === this.selection.url) ?? operation.servers[0];
  }

  private isReplaced(servers: ApiServer[]): boolean {
    return this.configuredServer !== undefined && servers.some(({ url }) => this.api.serverChoices.some((choice) => choice.url === url));
  }

  private fill(server: ApiServer): string {
    return fillServer(server, this.selection.variables);
  }
}

export function addressWithoutQuery(url: string): string {
  const { origin, pathname } = new URL(url);
  return origin + pathname;
}

function isComplete(url: string): boolean {
  return /^https?:/i.test(url) && URL.canParse(url) && !/\{|%7B/i.test(url);
}

function originOf(url: string): string {
  if (!isComplete(url)) throw new ApiError(`The API address ${url} is not complete. Choose a server and fill in its variables.`, { kind: 'address-incomplete', about: url });
  return new URL(url).origin;
}
