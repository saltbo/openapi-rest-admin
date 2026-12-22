import { type ReadApiOptions, readApi } from 'openapi-rest-admin';
import { simulate } from './simulate';

export function simulatedFetch(openapiDocUrl: string, adapter: ReadApiOptions['adapter']): typeof fetch {
  const loaded = new Map<string, Promise<Response>>();
  const load = async (address: string) => {
    if (!loaded.has(address)) loaded.set(address, fetch(address));
    return (await loaded.get(address)!).clone();
  };
  let answer: Promise<ReturnType<typeof simulate>> | undefined;
  return async (input) => {
    if (!(input instanceof Request)) return load(String(input));
    answer ??= readApi(openapiDocUrl, { adapter, fetch: (address) => load(String(address)) }).then(simulate);
    return (await answer)(input);
  };
}
