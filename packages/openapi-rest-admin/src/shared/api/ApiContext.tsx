import { createContext, type ReactNode, useContext, useMemo, useSyncExternalStore } from 'react';
import type { OpenedApi } from './ApiSource';
import { OpenedRecords } from './OpenedRecords';
import { PathParamResolver } from './PathParamResolver';

interface AdminApi extends OpenedApi {
  version: number;
  base: string;
  serviceId: string;
  serviceName: string;
  pageOf(address: string): string;
  groupPageOf(tag: string): string;
  addressOf(pathname: string): string;
  knownValues: Map<string, string>;
  openedRecords: OpenedRecords;
}

const ApiContext = createContext<Omit<AdminApi, 'version'> | null>(null);

export function ApiProvider({ api, base = '', serviceId = '', serviceName = '', children }: { api: OpenedApi; base?: string; serviceId?: string; serviceName?: string; children: ReactNode }) {
  const value = useMemo(
    () => ({
      ...api,
      base,
      serviceId,
      serviceName,
      pageOf: (address: string) => `${base}/r${address.replace(/[{}]/g, encodeURIComponent)}`,
      groupPageOf: (tag: string) => `${base}/actions${tag && `/${encodeURIComponent(tag)}`}`,
      addressOf: (pathname: string) => pathname.slice(`${base}/r`.length),
      knownValues: new Map<string, string>(),
      openedRecords: new OpenedRecords(),
    }),
    [api, base, serviceId, serviceName],
  );
  return <ApiContext value={value}>{children}</ApiContext>;
}

export function useApi(): AdminApi {
  const api = useContext(ApiContext);
  if (!api) throw new Error('useApi must be used within an ApiProvider');
  const { connection } = api;
  return { ...api, version: useSyncExternalStore(connection.subscribe, () => connection.version) };
}

export function missingValuesOf(template: string, address: string): string[] {
  const values = PathParamResolver.extractPathParams(address, template);
  return Object.keys(values).filter((name) => values[name] === `{${name}}`);
}
