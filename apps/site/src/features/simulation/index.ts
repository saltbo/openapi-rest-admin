import { type ReadApiOptions, readApi } from 'openapi-rest-admin';
import type { OnNotApplied, simulate } from './simulate';

interface Simulated {
  openapiDocUrl: string;
  adapter: ReadApiOptions['adapter'];
  server: string;
  onNotApplied: OnNotApplied;
  load?: typeof fetch;
}

export type { OnNotApplied };

export function simulatedFetch({ openapiDocUrl, adapter, server, onNotApplied, load: request = fetch }: Simulated): typeof fetch {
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
  const start = async () => {
    const [module, api] = await Promise.all([import('./simulate'), readApi(openapiDocUrl, { adapter, fetch: (address) => load(String(address)) })]);
    return module.simulate({ ...api, serverChoices: [{ url: new URL(server, location.origin).href }] }, onNotApplied);
  };
  let answer: Promise<ReturnType<typeof simulate>> | undefined;
  return async (input) => {
    if (!(input instanceof Request)) return load(String(input));
    answer ??= start().catch((error) => {
      answer = undefined;
      throw error;
    });
    return (await answer)(input);
  };
}
