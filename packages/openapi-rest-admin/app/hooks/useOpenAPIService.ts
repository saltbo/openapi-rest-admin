import { useQuery } from '@tanstack/react-query';
import { useAuth } from '../components/auth/AuthContext';
import type { AuthService } from '../lib/auth/authService';
import { type RuntimeConfig, useAppConfig } from '../lib/config';
import { createOpenAPIService, type OpenAPIService } from '../lib/core';

async function connect(config: RuntimeConfig, auth: AuthService): Promise<OpenAPIService> {
  const service = createOpenAPIService();
  await service.initialize(config.openapiDocUrl!, {
    session: auth,
    fetch: config.fetch,
    adapter: config.adapter,
    hooks: config.hooks,
  });
  const connection = service.getConnection();
  const chosen = auth.returnedFrom?.server;
  if (chosen && connection.servers.some((server) => server.url === chosen.url)) connection.selectServer(chosen);
  return service;
}

export function useOpenAPIService() {
  const { auth, state } = useAuth();
  const config = useAppConfig();
  const query = useQuery({
    queryKey: ['openapi-service', config.openapiDocUrl],
    queryFn: () => connect(config, auth),
    retry: false,
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
    enabled: state.status !== 'starting',
  });

  if (query.isError) {
    throw new Error(`Failed to initialize OpenAPI service: ${query.error}`);
  }

  return { service: query.data ?? null, isLoading: query.isPending };
}
