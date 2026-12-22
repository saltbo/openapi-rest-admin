import type { Parameter, Resource, Schema } from 'openapi-rest-admin';
import { type Fields } from './places';

const SORT = ['sort', 'sortby', 'orderby', 'ordering', 'sortfield', 'sortkey', 'sortcolumn', 'order'];
const DIRECTION = ['order', 'direction', 'dir', 'sortorder', 'sortdirection', 'sortdir', 'orderdirection'];
const ASCENDING = /^asc(ending)?$/i;
const DESCENDING = /^desc(ending)?$/i;
const WITH_DIRECTION = /^(.+?)[ _:.-](asc|desc)(ending)?$/i;

const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

const collator = new Intl.Collator('en', { numeric: true });

interface Order {
  field: string;
  isDescending: boolean;
}

export function sortRecords(resource: Resource, records: Fields[], query: URLSearchParams): Fields[] {
  const orders = ordersOf(resource, query);
  if (orders.length === 0) return records;
  const names = new Set([...Object.keys(resource.schema.properties ?? {}), ...records.flatMap(Object.keys)]);
  const keys = orders.flatMap(({ field, isDescending }) => {
    const key = keyOf(field, names);
    return key === undefined ? [] : [{ key, isDescending }];
  });
  if (keys.length === 0) return records;
  return [...records].sort((a, b) => {
    for (const { key, isDescending } of keys) {
      const result = compare(a[key], b[key], isDescending);
      if (result !== 0) return result;
    }
    return 0;
  });
}

function sortingOf({ operations }: Resource): { sort?: Parameter; direction?: Parameter } {
  const parameters = operations.list!.parameters.filter(({ in: place }) => place === 'query');
  const direction = parameters.find((parameter) => DIRECTION.includes(plain(parameter.name)) && isDirection(parameter));
  const sort = parameters.find((parameter) => SORT.includes(plain(parameter.name)) && parameter !== direction && choicesOf(parameter.schema).length > 0);
  return { sort, direction };
}

export function sortParametersOf(resource: Resource): string[] {
  const { sort, direction } = sortingOf(resource);
  return sort ? [sort.name, ...(direction ? [direction.name] : [])] : [];
}

function ordersOf(resource: Resource, query: URLSearchParams): Order[] {
  const { sort, direction } = sortingOf(resource);
  if (!sort) return [];
  const values = query.getAll(sort.name).flatMap((value) => value.split(','));
  const asked = direction && query.get(direction.name);
  const isDescending = asked ? DESCENDING.test(asked) : false;
  return values.flatMap((value) => {
    const order = readOrder(value);
    return order.field ? [{ field: order.field, isDescending: direction ? isDescending : order.isDescending }] : [];
  });
}

function readOrder(value: string): Order {
  if (/^[-+ ]/.test(value)) return { field: value.slice(1).trim(), isDescending: value.startsWith('-') };
  const [, field, direction] = WITH_DIRECTION.exec(value) ?? [];
  if (field) return { field, isDescending: /^desc/i.test(direction) };
  return { field: value.trim(), isDescending: false };
}

function keyOf(field: string, names: Set<string>): string | undefined {
  if (names.has(field)) return field;
  const like = [...names].filter((name) => plain(name) === plain(field));
  if (like.length === 1) return like[0];
  const longer = [...names].filter((name) => plain(name).startsWith(plain(field)));
  return plain(field) && longer.length === 1 ? longer[0] : undefined;
}

function compare(a: unknown, b: unknown, isDescending: boolean): number {
  const isMissing = (value: unknown) => value === undefined || value === null || value === '';
  if (isMissing(a) || isMissing(b)) return Number(isMissing(a)) - Number(isMissing(b));
  const result = typeof a === 'number' && typeof b === 'number' ? a - b : collator.compare(String(a), String(b));
  return isDescending ? -result : result;
}

function isDirection({ schema }: Parameter): boolean {
  const choices = choicesOf(schema);
  return choices.some((choice) => ASCENDING.test(choice)) && choices.some((choice) => DESCENDING.test(choice));
}

function choicesOf(schema: Schema): string[] {
  const { enum: choices = [] } = schema.type === 'array' ? (schema.items as Schema) : schema;
  return choices.filter((choice) => typeof choice === 'string' && choice !== '');
}
