import { useQuery } from '@tanstack/react-query';
import { useState } from 'react';
import { useLocation } from 'react-router-dom';
import { type OpenAPIService, PathParamResolver, type Resource } from '~/lib/core';
import type { PagePosition } from '~/lib/core/openapi-reset-client/src';

const SEARCH_PARAMETERS = ['search', 'q', 'query', 'keyword', 'keywords'];
const FIRST: PagePosition = { page: 1 };

export function searchParameterOf(resource: Resource): string | undefined {
  const queries = resource.operations.list.parameters.filter((parameter) => parameter.in === 'query');
  return queries.find((parameter) => SEARCH_PARAMETERS.includes(parameter.name.toLowerCase()))?.name;
}

export function useResourceList(service: OpenAPIService | null, resource: Resource | null) {
  const { pathname } = useLocation();
  const resourcePath = pathname.substring(2);
  const [trail, setTrail] = useState<PagePosition[]>([FIRST]);
  const [pageSize, setPageSize] = useState(10);
  const [search, setSearch] = useState('');
  const position = trail.at(-1)!;

  const query = useQuery({
    queryKey: ['resourceListData', resource?.id, resourcePath, service?.getConnection().version, position, pageSize, search],
    staleTime: 5,
    refetchOnMount: 'always',
    enabled: Boolean(service && resource),
    queryFn: () => {
      const searchParameter = searchParameterOf(resource!);
      return service!.getClient().list(resource!, {
        path: PathParamResolver.extractPathParams(resourcePath, resource!.operations.list.path),
        query: searchParameter && search ? { [searchParameter]: search } : {},
        position,
        pageSize,
      });
    },
  });
  const next = query.data?.next;

  return {
    page: query.data,
    error: query.error,
    isLoading: query.isPending,
    refetch: () => void query.refetch(),
    restart: () => {
      setTrail([FIRST]);
      void query.refetch();
    },
    pager: {
      number: 'page' in position ? position.page : trail.length,
      size: pageSize,
      goTo: (page: number, size: number) => {
        setTrail([{ page: size === pageSize ? page : 1 }]);
        setPageSize(size);
      },
      previous: trail.length > 1 ? () => setTrail(trail.slice(0, -1)) : undefined,
      next: next && (() => setTrail([...trail, next])),
    },
    search: (text: string) => {
      setSearch(text);
      setTrail([FIRST]);
    },
  };
}

export type ResourceListState = ReturnType<typeof useResourceList>;
