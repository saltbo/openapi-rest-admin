import type { RecordField, Resource, Schema } from '~/shared/api';
import { isStateText, isTime } from './kinds';

const NAMING = ['displayname', 'name', 'title', 'label', 'subject', 'fullname', 'username', 'login', 'email'];
const STATE = ['status', 'state', 'phase', 'type', 'kind', 'enabled', 'active'];
const CHIEF_STATE = ['status', 'state', 'phase'];
const CREATED = /^creat\w*(at|on|time|date|timestamp)?$/;
const FEW_FIELDS = 2;
const MOST_COLUMNS = 8;

const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

const CHANGED = /^(updat|modif|chang|last|clos|finish|complet|start|publish)\w*(at|on|time|date|timestamp)$/;
const TELLING_GROUPS = ['metadata', 'meta', 'status', 'state', 'attributes'];
const MOST_STATES = 3;

export type Column = Pick<RecordField, 'schema'> & { name: string; at: string[] };

export function columnsOf(resource: Resource, records: Record<string, unknown>[] = []): Column[] {
  const { identifier } = resource;
  if (resource.columns) return chosenColumns(resource, resource.columns);
  const fields = resource.fields.length > 0 ? resource.fields : fieldsFoundIn(records);
  const isIdentifier = ({ name }: RecordField) => identifier.recognized && identifier.at.length === 1 && identifier.at[0] === name;
  const isOrdered = '0' in fields && 'x-order' in (resource.schema.properties?.[fields[0].name] ?? {});
  const rankOf = (field: RecordField) => {
    if (isIdentifier(field)) return 0;
    return telling(field.name) ?? (field.required ? 3 : 4);
  };
  const shown = fields.filter((field) => isIdentifier(field) || isSimple(field.schema));
  const ranked = isOrdered ? shown : shown.map((field) => [rankOf(field), field] as const).sort(([a], [b]) => a - b).map(([, field]) => field);
  const inside = identifierInside(resource);
  const nested = ranked.length < FEW_FIELDS ? tellingInside(resource, inside) : [];
  const own = ranked.length > 0 || inside || nested.length > 0 ? ranked : fields;
  return [...(inside ? [inside] : []), ...own.map(({ name, schema }) => ({ name, schema, at: [name] })), ...nested].slice(0, MOST_COLUMNS);
}

function chosenColumns({ identifier, schema }: Resource, places: string[][]): Column[] {
  const all = [...(identifier.recognized ? [identifier.at] : []), ...places];
  return [...new Map(all.map((at) => [at.join('.'), columnAt(schema, at)])).values()];
}

function telling(name: string): number | undefined {
  if (NAMING.includes(plain(name))) return 1;
  return STATE.includes(plain(name)) ? 2 : undefined;
}

function tellingInside({ schema }: Resource, identifying?: Column): Column[] {
  const groups = Object.entries(schema.properties ?? {}) as [string, Schema][];
  const inside = groups.flatMap(([group, { properties = {} }]) =>
    Object.entries(properties as Record<string, Schema>).flatMap(([name, field]) => {
      const rank = telling(name) ?? (CREATED.test(plain(name)) ? 3 : undefined);
      return rank !== undefined && isSimple(field) ? [{ rank, column: columnAt(schema, [group, name]) }] : [];
    }),
  );
  return inside.sort((one, other) => one.rank - other.rank).flatMap(({ column }) => (column.name === identifying?.name ? [] : [column]));
}

function columnAt(record: Schema, at: string[]): Column {
  const described = at.reduce<Schema | undefined>((node, field) => node?.properties?.[field] as Schema | undefined, record);
  return { name: at.join('.'), schema: described ?? { type: 'string' }, at };
}

function fieldsFoundIn(records: Record<string, unknown>[]): RecordField[] {
  const found = new Map<string, unknown>();
  for (const record of records) {
    for (const [name, value] of Object.entries(record ?? {})) if (value !== null && !found.has(name)) found.set(name, value);
  }
  return [...found].map(([name, value]) => ({ name, required: false, schema: { type: typeof value === 'object' ? 'object' : (typeof value as 'string') } }));
}

export const isUndescribed = ({ kind, fields, valueField }: Resource) => kind === 'records' && fields.length === 0 && valueField === undefined;

function identifierInside({ identifier, schema }: Resource): Column | undefined {
  return identifier.recognized && identifier.at.length > 1 ? columnAt(schema, identifier.at) : undefined;
}

export function nameOf(resource: Resource, record: Record<string, unknown>): string | undefined {
  return namedIn(resource.fields.length > 0 ? resource.fields.map((field) => field.name) : Object.keys(record), record);
}

export function namedIn(fields: string[], record: Record<string, unknown>): string | undefined {
  const names = fields.filter((name) => typeof record?.[name] === 'string' && record[name] !== '');
  return NAMING.map((naming) => names.find((name) => plain(name) === naming))
    .filter((name) => name !== undefined)
    .map((name) => String(record[name]))[0];
}

function isSimple(schema: Schema): boolean {
  const { type, format } = schema;
  if (format === 'password' || format === 'byte' || format === 'binary') return false;
  if (type === 'array') return isSimple((schema.items ?? {}) as Schema) && Boolean((schema.items as Schema | undefined)?.type);
  return type !== undefined && ['string', 'integer', 'number', 'boolean'].includes(type as string);
}

export function shownFields({ fields, hiddenFields }: Resource, record: Record<string, unknown>) {
  const known = [...fields.map((field) => field.name), ...hiddenFields];
  const others = Object.keys(record).filter((name) => !known.includes(name));
  return [...fields.filter(({ name }) => name in record), ...others.map((name) => ({ name, schema: {}, required: false }))];
}

const leafOf = ({ name }: Pick<Column, 'name'>) => plain(name.split('.').at(-1)!);
const isNaming = (column: Column) => NAMING.includes(leafOf(column));
const isTelling = (column: Column) => STATE.includes(leafOf(column));
const isCreated = (column: Column) => isTime(column.schema) && CREATED.test(leafOf(column));

export interface Row {
  lead: Column;
  beneath?: Column;
  others: Column[];
}

export function rowOf(resource: Resource, records: Record<string, unknown>[] = []): Row {
  const columns = columnsOf(resource, records);
  const { identifier } = resource;
  const [first, ...rest] = columns;
  const identifying = identifier.recognized && identifier.at.join('.') === first?.at.join('.') ? first : undefined;
  const naming = identifying && !isNaming(identifying) ? rest.filter(isNaming).sort((a, b) => NAMING.indexOf(leafOf(a)) - NAMING.indexOf(leafOf(b)))[0] : undefined;
  const others = rest.filter((column) => column !== naming);
  const isArranged = resource.columns !== undefined || resource.fields.some(({ name }) => 'x-order' in (resource.schema.properties?.[name] ?? {}));
  return { lead: naming ?? first, ...(naming && { beneath: first }), others: isArranged ? others : inOrderOfSpeech(resource, others) };
}

function inOrderOfSpeech({ fields }: Resource, columns: Column[]): Column[] {
  const states = columns.filter(isTelling);
  const all = [...columns, ...fields.map(({ name, schema }) => ({ name, schema, at: [name] }))];
  const time = all.find(isCreated) ?? all.find(({ schema }) => isTime(schema));
  const isSame = (column: Column) => column.at.join('.') === time?.at.join('.');
  return [...states, ...(time ? [time] : []), ...columns.filter((column) => !states.includes(column) && !isSame(column))];
}

export interface Fact extends Column {
  value: unknown;
}

export function factsOf(resource: Resource, record: Record<string, unknown>): Fact[] {
  const properties = (resource.schema.properties ?? {}) as Record<string, Schema>;
  const outer = Object.entries(record).map(([name, value]): Fact => ({ name, at: [name], value, schema: properties[name] ?? {} }));
  const inner = outer.flatMap(({ name: group, value, schema }) =>
    TELLING_GROUPS.includes(plain(group)) && isGroup(value)
      ? Object.entries(value).map(([name, held]): Fact => ({ name: `${group}.${name}`, at: [group, name], value: held, schema: (schema.properties?.[name] ?? {}) as Schema }))
      : [],
  );
  const told = (facts: Fact[]) => facts.filter(({ value }) => value !== null && value !== undefined && value !== '' && typeof value !== 'object');
  const among = (wanted: (facts: Fact[]) => Fact[]) => {
    const found = wanted(told(outer));
    return found.length > 0 ? found : wanted(told(inner));
  };
  const states = among((facts) => [
    ...facts.filter((fact) => CHIEF_STATE.includes(leafOf(fact)) && ((fact.schema.enum?.length ?? 0) > 1 || isStateText(fact.name, fact.value))),
    ...facts.filter((fact) => ['enabled', 'active'].includes(leafOf(fact))),
  ]).slice(0, MOST_STATES);
  const isShownTime = (fact: Fact) => isTime(fact.schema, fact.value);
  const times = among((facts) => [
    ...facts.filter((fact) => isShownTime(fact) && CREATED.test(leafOf(fact))).slice(0, 1),
    ...facts.filter((fact) => isShownTime(fact) && CHANGED.test(leafOf(fact))).slice(0, 1),
  ]);
  return [...states, ...times];
}

const isGroup = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
