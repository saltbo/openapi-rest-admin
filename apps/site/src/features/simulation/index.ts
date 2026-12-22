import { type ReadApiOptions, readApi } from 'openapi-rest-admin';
import type { simulate } from './simulate';

export function simulatedFetch(openapiDocUrl: string, adapter: ReadApiOptions['adapter'], server: string, request: typeof fetch = fetch): typeof fetch {
  const loaded = new Map<string, Promise<Response>>();
  const load = async (address: string) => {
    if (!loaded.has(address)) loaded.set(address, request(address));
    const response = await loaded.get(address)!.catch((error) => {
      loaded.delete(address);
      throw error;
    });
    if (!response.ok) loaded.delete(address);
    return response.clone();
  };
  let answer: Promise<ReturnType<typeof simulate>> | undefined;
  return async (input) => {
    if (!(input instanceof Request)) return load(String(input));
    answer ??= Promise.all([import('./simulate'), readApi(openapiDocUrl, { adapter, fetch: (address) => load(String(address)) })]).then(([module, api]) =>
      module.simulate({ ...api, serverChoices: [{ url: new URL(server, location.origin).href }] }),
    );
    return (await answer)(input);
  };
}
