import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { prepareRequest, type Resource, useApi } from '~/shared/api';

export function useRecord(resource: Resource, address: string | null) {
  const { client, version } = useApi();
  return useQuery({
    queryKey: ['records', resource.id, address, 'record', version],
    enabled: address !== null,
    queryFn: async () => {
      const { operation, options } = prepareRequest(resource, 'read', address!);
      return ((await client.read(resource, operation, options)) ?? null) as unknown;
    },
  });
}

export function useObject(resource: Resource, address: string, query: Record<string, unknown>) {
  const { client, version } = useApi();
  return useQuery({
    queryKey: ['records', resource.id, address, 'object', query, version],
    placeholderData: keepPreviousData,
    queryFn: async () => {
      const { operation, options } = prepareRequest(resource, 'read', address);
      return ((await client.read(resource, operation, { ...options, query })) ?? null) as unknown;
    },
  });
}
