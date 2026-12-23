import type { Adapter, RequestHooks } from './adapter.js';

/** One text for everyone, or one for each language of the interface. */
export type ConsoleText = string | { en: string; 'zh-CN': string };

/** One thing to know about a service, such as its version or the team that runs it. */
export interface ConsoleFact {
  name: ConsoleText;
  value: ConsoleText;
}

export interface ConsoleService {
  /** Names the service in the address of its admin. Lowercase letters, digits, and hyphens. */
  id: string;
  name: string;
  /** The heading the service stands under. */
  group?: ConsoleText;
  /** What the first page says about the service, in a line. */
  description?: ConsoleText;
  /** Short facts about the service. Facts of the same name stand in one column of the first page. */
  facts?: ConsoleFact[];
  /** The address of the OpenAPI document. */
  openapiDocUrl: string;
  /** The address of the API. The admin of the service sends requests to addresses under it and to no other, whatever the document says. */
  server: string;
  /** How the API departs from the conventions: an adapter, or the address of a JSON or YAML file that holds one. */
  adapter?: string | Adapter;
  /** "oidc" sends the token of the shared sign-in to the server. "entered", the default, leaves it to each person to enter credentials for this service. */
  auth?: 'entered' | 'oidc';
  /** Sends the requests through the server of the console, for an API that does not allow them from another site. */
  forwarded?: boolean;
}

export interface ConsoleSignIn {
  issuer: string;
  clientId: string;
  /** "openid profile email offline_access" when left out. */
  scope?: string;
  audience?: string;
  /** Further addresses that the provider answers at. The image of the console allows the browser to reach them. */
  origins?: string[];
}

/** The configuration of a console. It is plain data that every visitor can read. console.schema.json describes the same format. */
export interface ConsoleConfig {
  $schema?: string;
  title?: string;
  /** What the first page says above the services, in Markdown. */
  introduction?: ConsoleText;
  oidc?: ConsoleSignIn;
  services: ConsoleService[];
}

/** Code of the page for one service. */
export interface ServiceCode {
  /** Carries the requests for the document, the adapter, and the API, in place of the browser's own fetch and of forwarding. */
  fetch?: typeof fetch;
  hooks?: RequestHooks;
  /** false when the requests need no credentials from the person, because the page adds them or answers the requests itself. The admin then asks for none. */
  asksForCredentials?: boolean;
}

export interface ConsoleOptions {
  /** The path of the page that the console is on. */
  basename?: string;
  /** Gives the code for a service, or nothing. */
  codeOf?: (service: ConsoleService) => ServiceCode | undefined;
}
