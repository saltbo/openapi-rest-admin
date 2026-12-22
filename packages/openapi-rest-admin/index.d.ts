import type { Adapter, RequestHooks } from './adapter.js';
import type { Api, ReadApiOptions } from './api.js';
import type { ConsoleConfig, ConsoleOptions, ConsoleService } from './console.js';

export type * from './adapter.js';
export type * from './api.js';
export type * from './console.js';

export interface RuntimeConfig {
  /** The address of the OpenAPI document. */
  openapiDocUrl: string;
  /** The name at the top of the admin and in the title of the page. Without it the admin shows the title of the document and leaves the page's own title alone. */
  siteTitle?: string;
  /** The address of the API, in place of the servers in the document. Requests go to addresses under it and to no other. */
  server?: string;
  /** The path of the page that the admin is on. */
  basename?: string;
  oidcIssuer?: string;
  oidcClientId?: string;
  oidcRedirectUri?: string;
  oidcResponseType?: string;
  oidcScope?: string;
  oidcAudience?: string;
  /** Carries the requests for the document, the adapter, and the API, in place of the browser's own fetch. It gets a Request for the API. */
  fetch?: typeof fetch;
  /** How the API departs from the conventions: an adapter, or the address of a JSON or YAML file that holds one. */
  adapter?: string | Adapter;
  /** Code that changes each request before it is sent, and each response before it is read. */
  hooks?: RequestHooks;
  /** false when the requests need no credentials from the person, because the page adds them or answers the requests itself. The admin then asks for none. */
  asksForCredentials?: boolean;
}

/** Shows the admin inside the first element that the selector finds, in place of what the element holds. */
export declare function createAdminInterface(selector: string, config: RuntimeConfig): { unmount: () => void };

/** Shows a console over several services. The configuration is given as an object, or as the address of a JSON or YAML file. With a single service the console is that service's admin. */
export declare function createConsoleInterface(selector: string, config: string | ConsoleConfig, options?: ConsoleOptions): { unmount: () => void };

/** Checks the configuration of a console, given as an object or as the text of a JSON or YAML file. Throws an error that names every mistake. */
export declare function readConsoleConfig(source: unknown): ConsoleConfig;

/** Whether a complete address is at the server of a service, or under it. */
export declare function isServiceAddress(service: ConsoleService, address: string): boolean;

/** Calls the listener with the language and the theme that the interface is in, now and whenever they change, so that the page around it can follow. Returns a function that stops it. */
export declare function watchPreferences(listener: (shown: { language: 'en' | 'zh-CN'; theme: 'light' | 'dark' }) => void): () => void;

/** Reads the document into the resources the admin would show, without an interface. The first argument is the address of the document. */
export declare function readApi(openapiDocUrl: string, options?: ReadApiOptions): Promise<Api>;

interface OpenAPIRestAdmin {
  createAdminInterface: typeof createAdminInterface;
  createConsoleInterface: typeof createConsoleInterface;
  isServiceAddress: typeof isServiceAddress;
  readApi: typeof readApi;
  readConsoleConfig: typeof readConsoleConfig;
  watchPreferences: typeof watchPreferences;
}

declare global {
  interface Window {
    OpenAPIRestAdmin: OpenAPIRestAdmin;
  }
}

declare const _default: OpenAPIRestAdmin;
export default _default;
