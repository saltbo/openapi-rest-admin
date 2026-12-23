import type { ListOptions, PagePosition, SecurityScheme } from '~/shared/api';
import { type FieldText, readFieldText } from '~/shared/ui/value-field';

export const PAGE_SIZES = [10, 25, 50, 100];
export const USUAL_PAGE_SIZE = 25;

export interface ListState {
  position: PagePosition;
  pageSize: number;
  search: string;
  sort: string;
  filters: Record<string, string[]>;
}

const FILTER = 'filter.';
const OWN = ['page', 'at', 'next', 'size', 'search', 'sort'];

export function readListState(params: URLSearchParams): ListState {
  const filters: Record<string, string[]> = {};
  for (const name of new Set(params.keys())) {
    if (name.startsWith(FILTER)) filters[name.slice(FILTER.length)] = params.getAll(name);
  }
  const size = Number(params.get('size'));
  return {
    position: readPosition(params),
    pageSize: PAGE_SIZES.includes(size) ? size : USUAL_PAGE_SIZE,
    search: params.get('search') ?? '',
    sort: params.get('sort') ?? '',
    filters,
  };
}

export function writeListState(params: URLSearchParams, state: ListState, schemes: Record<string, SecurityScheme>): URLSearchParams {
  const written = new URLSearchParams([...params].filter(([name]) => !OWN.includes(name) && !name.startsWith(FILTER)));
  const { position, pageSize, search, sort, filters } = state;
  if (search) written.set('search', search);
  for (const [name, values] of Object.entries(filters)) for (const value of values) written.append(FILTER + name, value);
  if (sort) written.set('sort', sort);
  if (pageSize !== USUAL_PAGE_SIZE) written.set('size', String(pageSize));
  if ('at' in position) written.set('at', String(position.at));
  else if ('url' in position) written.set('next', withoutKeys(position.url, schemes));
  else if (position.page > 1) written.set('page', String(position.page));
  return written;
}

export function queryOf({ search, sort, filters }: ListState, options: ListOptions): Record<string, unknown> {
  const texts = Object.entries(filters).flatMap(([name, values]) => {
    const parameter = options.filters.find((candidate) => candidate.name === name);
    if (!parameter) return [];
    const text: FieldText = parameter.schema.type === 'array' ? values : values[0];
    return [[name, readFieldText(parameter.schema, text)]];
  });
  return {
    ...Object.fromEntries(texts),
    ...options.sorts.find((choice) => choice.key === sort)?.values,
    ...(options.search && search && { [options.search.name]: search }),
  };
}

export const isFirstPage = (position: PagePosition) => 'page' in position && position.page <= 1;

function readPosition(params: URLSearchParams): PagePosition {
  const url = params.get('next');
  if (url) return { url };
  const at = params.get('at');
  if (at) return { at };
  const page = Number(params.get('page'));
  return { page: Number.isInteger(page) && page > 1 ? page : 1 };
}

function withoutKeys(url: string, schemes: Record<string, SecurityScheme>): string {
  const keys = Object.values(schemes).flatMap((scheme) => (scheme.type === 'apiKey' && scheme.in === 'query' ? [scheme.parameter] : []));
  const [address, search = ''] = url.split('?');
  const kept = search.split('&').filter((pair) => pair && !keys.includes(decodeURIComponent(pair.split('=')[0])));
  return kept.length > 0 ? `${address}?${kept.join('&')}` : address;
}
