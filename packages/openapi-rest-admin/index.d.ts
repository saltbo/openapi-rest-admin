// Type definitions for openapi-rest-admin - Standalone Mode

// Standalone assets information
export interface StandaloneAssets {
  js: string;
  css: string;
}

export declare const standaloneAssets: StandaloneAssets;

export declare function getAssetUrl(baseUrl: string, filename: string): string;

import type { Adapter, RequestHooks } from './adapter';
import type { Api, ReadApiOptions } from './api';

export type * from './adapter';
export type * from './api';

// Runtime configuration interface
export interface RuntimeConfig {
  openapiDocUrl?: string;
  siteTitle?: string;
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
  [key: string]: any;
}

// Admin interface creation function
export declare function createAdminInterface(
  selector: string, 
  config?: RuntimeConfig
): {
  unmount: () => void;
};

/** Reads the document into the resources the admin would show, without an interface. The first argument is the address of the document. */
export declare function readApi(openapiDocUrl: string, options?: ReadApiOptions): Promise<Api>;

// Global namespace for script tag usage
declare global {
  interface Window {
    OpenAPIRestAdmin: {
      createAdminInterface: typeof createAdminInterface;
      readApi: typeof readApi;
    };
  }
}

// Default export for ES modules
declare const _default: {
  createAdminInterface: typeof createAdminInterface;
  readApi: typeof readApi;
};

export default _default;
