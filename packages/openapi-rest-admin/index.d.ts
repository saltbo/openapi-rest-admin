import type { Adapter, RequestHooks } from './adapter';
import type { Api, ReadApiOptions } from './api';

export type * from './adapter';
export type * from './api';

export interface RuntimeConfig {
  /** The address of the OpenAPI document. */
  openapiDocUrl: string;
  /** The name at the top of the admin and in the title of the page. Without it the admin shows the title of the document and leaves the page's own title alone. */
  siteTitle?: string;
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
}

/** Shows the admin inside the first element that the selector finds, in place of what the element holds. */
export declare function createAdminInterface(selector: string, config: RuntimeConfig): { unmount: () => void };

/** Reads the document into the resources the admin would show, without an interface. The first argument is the address of the document. */
export declare function readApi(openapiDocUrl: string, options?: ReadApiOptions): Promise<Api>;

declare global {
  interface Window {
    OpenAPIRestAdmin: { createAdminInterface: typeof createAdminInterface; readApi: typeof readApi };
  }
}

declare const _default: { createAdminInterface: typeof createAdminInterface; readApi: typeof readApi };
export default _default;
