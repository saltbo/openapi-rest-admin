import { QueryClient } from '@tanstack/react-query';
import type { AuthService } from '~/features/session';
import type { ApiSource, SessionSource } from '~/shared/api';
import { createToastManager } from '~/shared/ui/toast';

export interface ServiceConfig extends ApiSource {
  siteTitle?: string;
}

export interface Service {
  config: ServiceConfig;
  session: SessionSource;
  waitsForSession: boolean;
  queries: QueryClient;
  toasts: ReturnType<typeof createToastManager>;
}

export function createService(config: ServiceConfig, session: SessionSource, waitsForSession: boolean): Service {
  return {
    config,
    session,
    waitsForSession,
    queries: new QueryClient({ defaultOptions: { queries: { retry: false, refetchOnWindowFocus: false } } }),
    toasts: createToastManager(),
  };
}

export const NO_SESSION: SessionSource = { tokenFor: () => undefined };

export const sharedSession = (auth: AuthService, server: string): SessionSource => ({
  tokenFor: (origin) => (origin === new URL(server).origin ? auth.accessToken : undefined),
  onSignedOut: auth.onSignedOut,
});
