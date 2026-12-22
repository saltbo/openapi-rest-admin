import { useSyncExternalStore } from 'react';
import type { ApiConnection } from '../lib/core/openapi-reset-client/src';

const subscribeToNothing = () => () => undefined;

export function useConnectionVersion(connection: ApiConnection | undefined): number {
  return useSyncExternalStore(connection?.subscribe ?? subscribeToNothing, () => connection?.version ?? 0);
}
