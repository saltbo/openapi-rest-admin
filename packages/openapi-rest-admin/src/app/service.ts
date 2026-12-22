import { QueryClient } from '@tanstack/react-query';
import { AuthService, type SignInConfig } from '~/features/session';
import type { ApiSource } from '~/shared/api';
import { createToastManager } from '~/shared/ui/toast';

export interface ServiceConfig extends ApiSource, SignInConfig {
  siteTitle?: string;
}

export interface Service {
  config: ServiceConfig;
  auth: AuthService;
  queries: QueryClient;
  toasts: ReturnType<typeof createToastManager>;
}

export function createService(config: ServiceConfig): Service {
  return {
    config,
    auth: new AuthService(config),
    queries: new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } }),
    toasts: createToastManager(),
  };
}
