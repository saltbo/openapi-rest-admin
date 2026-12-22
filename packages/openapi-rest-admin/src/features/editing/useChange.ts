import { useMutation, useQueryClient } from '@tanstack/react-query';
import { type ApiAnswer, type OperationRole, prepareRequest, type Resource, type ResourceAction, useApi } from '~/shared/api';

export interface Target {
  resource: Resource;
  page: string;
  record?: Record<string, unknown>;
}

export interface Change {
  query?: Record<string, unknown>;
  body?: unknown;
}

export function useChange({ resource, page, record }: Target, use: OperationRole | ResourceAction, onDone: (answer: ApiAnswer, change: Change) => void | Promise<void>) {
  const { client } = useApi();
  const queries = useQueryClient();
  return useMutation<ApiAnswer, Error, Change>({
    gcTime: 0,
    mutationFn: async ({ query, body }) => {
      const { operation, options } = prepareRequest(resource, use, page, resource.identifier.recognized ? record : undefined);
      return client.send(operation, { ...options, query, body });
    },
    onSuccess: async (answer, change) => {
      await onDone(answer, change);
      void queries.invalidateQueries({ queryKey: ['records'], predicate: ({ queryKey }) => use !== 'delete' || !queryKey.includes('record') });
    },
  });
}
