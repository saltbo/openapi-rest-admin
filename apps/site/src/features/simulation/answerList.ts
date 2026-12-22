import type { Operation, Resource, Schema } from 'openapi-rest-admin';
import type { Collection } from './Collection';
import { fit } from './fit';
import { type Fields, place } from './places';
import { sortParametersOf, sortRecords } from './sort';

const PAGE_SIZE = 10;
const SEARCH_PARAMETERS = ['search', 'q', 'query', 'keyword', 'keywords'];
const VALUE_TYPES = ['string', 'integer', 'number', 'boolean'];

const SEPARATORS: Record<string, string> = { form: ',', spaceDelimited: ' ', pipeDelimited: '|' };

const textsOf = (value: unknown) => [value].flat().filter((item) => typeof item !== 'object').map(String);

export function answerList(resource: Resource, collection: Collection, url: URL): Response {
  const { listAt, pagination, operations, valueField } = resource;
  const records = select(resource, collection, url.searchParams);
  const isWhole = pagination.style === 'none' && !pagination.nextAt;
  const size = isWhole ? records.length : sizeOf(operations.list!, pagination.sizeParameter, url.searchParams);
  const start = startOf(resource, collection, records, size, url.searchParams);
  const end = start + size;
  const hasMore = end < records.length;
  const shown = records.slice(start, end);
  let answer = place(valueField === undefined ? shown : shown.map((record) => record[valueField]), listAt);
  if (pagination.totalAt) answer = place(records.length, pagination.totalAt, answer);
  if (pagination.moreAt) answer = place(hasMore, pagination.moreAt, answer);
  if (pagination.nextAt) answer = place(hasMore ? nextOf(resource, url, end, size) : null, pagination.nextAt, answer);
  const isUnsaid = pagination.style === 'cursor' && !pagination.moreAt && !pagination.nextAt;
  return Response.json(answer, isUnsaid && hasMore ? { headers: { link: `<${addressAt(url, pagination.parameter!, collection.identifierOf(records[end - 1]) ?? String(end))}>; rel="next"` } } : {});
}

export function notApplied(resource: Resource, query: URLSearchParams): string[] {
  const { operations, pagination, query: preset } = resource;
  const { list } = operations;
  if (!list) return [];
  const applied = [pagination.parameter, pagination.sizeParameter, searchOf(list)?.name, ...sortParametersOf(resource), ...Object.keys(preset.list ?? {})];
  const fields = list.parameters.filter(({ name }) => VALUE_TYPES.includes(typeOfValues(resource.schema.properties?.[name] as Schema | undefined) ?? '')).map(({ name }) => name);
  return [...new Set(query.keys())].filter((name) => query.get(name) !== '' && !applied.includes(name) && !fields.includes(name));
}

const searchOf = ({ parameters }: Operation) => parameters.find(({ name, in: place }) => place === 'query' && SEARCH_PARAMETERS.includes(name.toLowerCase()));

export function select(resource: Resource, collection: Collection, query: URLSearchParams): Fields[] {
  const { operations, schema, pagination } = resource;
  const paging = [pagination.parameter, pagination.sizeParameter];
  const filters = operations.list!.parameters.flatMap((parameter) => {
    const field = schema.properties?.[parameter.name] as Schema | undefined;
    const given = query.getAll(parameter.name).flatMap((value) => (parameter.schema.type === 'array' ? value.split(SEPARATORS[parameter.style ?? 'form'] ?? ',') : [value]));
    const isAll = given.some((value) => asksForAll(value, valuesOf(parameter.schema), valuesOf(field)));
    const isFilter = !isAll && parameter.in === 'query' && given.length > 0 && !paging.includes(parameter.name) && VALUE_TYPES.includes(typeOfValues(field) ?? '');
    return isFilter ? [{ ...parameter, field, given }] : [];
  });
  const found = () => collection.records.filter((record) => filters.every(({ name, given }) => textsOf(record[name]).some((text) => given.includes(text))));
  if (found().length === 0) {
    const owners = filters.filter(({ required, field }) => required && field?.type !== 'boolean' && !field?.enum);
    if (owners.length > 0) collection.addMatching(Object.fromEntries(owners.map(({ name, given, field }) => [name, fit(field?.type === 'array' ? given : given[0], field)])));
  }

  const search = searchOf(operations.list!);
  const text = (search && query.get(search.name)?.toLowerCase()) ?? '';
  const narrowed = found().filter((record) => !text || Object.values(record).flatMap(textsOf).some((value) => value.toLowerCase().includes(text)));
  return sortRecords(resource, narrowed, query);
}

const itemOf = (schema: Schema | undefined) => (schema?.type === 'array' ? (schema.items as Schema | undefined) : schema);
const typeOfValues = (schema: Schema | undefined) => itemOf(schema)?.type;
const valuesOf = (schema: Schema | undefined) => itemOf(schema)?.enum?.map(String);

function asksForAll(value: string, offered: string[] | undefined, held: string[] | undefined): boolean {
  if (!offered?.includes(value)) return false;
  return held ? !held.includes(value) : /^(all|any)$/i.test(value);
}

function sizeOf({ parameters }: Operation, name: string | undefined, query: URLSearchParams): number {
  const declared = parameters.find((parameter) => parameter.in === 'query' && parameter.name === name)?.schema.default;
  return Number(name && query.get(name)) || Number(declared) || PAGE_SIZE;
}

function startOf(resource: Resource, collection: Collection, records: Fields[], size: number, query: URLSearchParams): number {
  const { style, parameter = POSITION, startsAtZero, nextAt } = resource.pagination;
  const position = query.get(parameter);
  if (position === null || position === '') return 0;
  if (style === 'page') return (Number(position) - (startsAtZero ? 0 : 1)) * size;
  if (style === 'cursor' && !nextAt && resource.identifier.recognized) return records.findIndex((record) => collection.identifierOf(record) === position) + 1;
  return Number(position);
}

const POSITION = 'offset';

function nextOf({ pagination }: Resource, url: URL, end: number, size: number): string {
  const { style, parameter = POSITION, startsAtZero } = pagination;
  if (style === 'cursor') return String(end);
  return addressAt(url, parameter, String(style === 'page' ? end / size + (startsAtZero ? 0 : 1) : end));
}

function addressAt(url: URL, parameter: string, position: string): string {
  const next = new URL(url);
  next.searchParams.set(parameter, position);
  return next.href;
}
