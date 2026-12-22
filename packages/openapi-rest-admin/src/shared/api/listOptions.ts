import { type ApiParameter, isPagingParameter, type ApiOperation, type Pagination, type Schema, type SecurityScheme } from './openapi';

export interface SortChoice {
  key: string;
  field: string;
  direction: 'ascending' | 'descending' | null;
  values: Record<string, unknown>;
}

export interface ListOptions {
  search?: ApiParameter;
  sorts: SortChoice[];
  filters: ApiParameter[];
}

const SEARCH = ['search', 'q', 'query', 'keyword', 'keywords', 'searchterm'];
const SORT = ['sort', 'sortby', 'orderby', 'ordering', 'sortfield', 'sortkey', 'sortcolumn', 'order'];
const DIRECTION = ['order', 'direction', 'dir', 'sortorder', 'sortdirection', 'sortdir', 'orderdirection'];
const ASCENDING = /^asc(ending)?$/i;
const DESCENDING = /^desc(ending)?$/i;
const WITH_DIRECTION = /^(.+?)[ _:.-](asc|desc)(ending)?$/i;

const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

export function listOptionsOf({ parameters: offered }: ApiOperation, pagination: Pagination, schemes: Record<string, SecurityScheme> = {}): ListOptions {
  const keys = keysOf(schemes);
  const { parameter: position, sizeParameter } = { parameter: undefined, ...pagination };
  const parameters = offered.filter(
    ({ name, in: place }) => place === 'query' && name !== position && name !== sizeParameter && !isPagingParameter(name) && !keys.includes(name),
  );
  const search = SEARCH.map((name) => parameters.find((candidate) => plain(candidate.name) === name && isText(candidate.schema))).find(Boolean);
  const { sorts, used } = readSorts(parameters);
  return { search, sorts, filters: parameters.filter((parameter) => parameter !== search && !used.includes(parameter)) };
}

export function readOptionsOf({ parameters }: ApiOperation, schemes: Record<string, SecurityScheme> = {}): ListOptions {
  const keys = keysOf(schemes);
  return { sorts: [], filters: parameters.filter(({ name, in: place }) => place === 'query' && !keys.includes(name)) };
}

function keysOf(schemes: Record<string, SecurityScheme>): string[] {
  return Object.values(schemes).flatMap((scheme) => (scheme.type === 'apiKey' && scheme.in === 'query' ? [scheme.parameter] : []));
}

function readSorts(parameters: ApiParameter[]): { sorts: SortChoice[]; used: ApiParameter[] } {
  const direction = parameters.find((parameter) => DIRECTION.includes(plain(parameter.name)) && directionsOf(parameter));
  const sort = parameters.find((parameter) => SORT.includes(plain(parameter.name)) && parameter !== direction && choicesOf(parameter.schema).length > 0);
  if (!sort) return { sorts: [], used: [] };
  const names = choicesOf(sort.schema);
  const directions = direction && directionsOf(direction);
  if (!directions) return { sorts: names.map((name) => readChoice(sort.name, name, names)), used: [sort] };
  return {
    sorts: names.flatMap((field) => [
      { key: field, field, direction: 'ascending', values: { [sort.name]: field, [direction.name]: directions.ascending } },
      { key: `-${field}`, field, direction: 'descending', values: { [sort.name]: field, [direction.name]: directions.descending } },
    ]),
    used: [sort, direction],
  };
}

function readChoice(parameter: string, value: string, choices: string[]): SortChoice {
  const values = { [parameter]: value };
  if (/^[-+]/.test(value)) return { key: value, field: value.slice(1), direction: value.startsWith('-') ? 'descending' : 'ascending', values };
  const [, field, direction] = WITH_DIRECTION.exec(value) ?? [];
  if (field) return { key: value, field, direction: /^asc/i.test(direction) ? 'ascending' : 'descending', values };
  return { key: value, field: value, direction: choices.includes(`-${value}`) ? 'ascending' : null, values };
}

function directionsOf({ schema }: ApiParameter): { ascending: string; descending: string } | undefined {
  const choices = choicesOf(schema);
  const ascending = choices.find((choice) => ASCENDING.test(choice));
  const descending = choices.find((choice) => DESCENDING.test(choice));
  return ascending && descending ? { ascending, descending } : undefined;
}

function choicesOf(schema: Schema): string[] {
  const { enum: choices = [] } = schema.type === 'array' ? (schema.items as Schema) : schema;
  return choices.filter((choice) => typeof choice === 'string' && choice !== '');
}

function isText({ type, enum: choices }: Schema): boolean {
  return (type === undefined || type === 'string') && !choices;
}
