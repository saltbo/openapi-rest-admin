import type { RecordField, Resource, Schema } from '~/shared/api';

const NAMING = ['displayname', 'name', 'title', 'label', 'subject', 'fullname', 'username', 'login', 'email'];
const STATE = ['status', 'state', 'phase', 'type', 'kind', 'enabled', 'active'];
const ADDRESS = /(url|uri|href)s?$/;
const CREATED = /^creat\w*(at|on|time|date|timestamp)?$/;
const FEW_FIELDS = 2;
const MOST_COLUMNS = 12;

const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

const isAddress = ({ name, schema }: RecordField) => schema.format === 'uri' || ADDRESS.test(plain(name));

export type Column = Pick<RecordField, 'schema'> & { name: string; at: string[] };

export function columnsOf(resource: Resource, records: Record<string, unknown>[] = []): Column[] {
  const { identifier } = resource;
  if (resource.columns) return chosenColumns(resource, resource.columns);
  const fields = resource.fields.length > 0 ? resource.fields : fieldsFoundIn(records);
  const isIdentifier = ({ name }: RecordField) => identifier.recognized && identifier.at.length === 1 && identifier.at[0] === name;
  const isOrdered = '0' in fields && 'x-order' in (resource.schema.properties?.[fields[0].name] ?? {});
  const rankOf = (field: RecordField) => {
    if (isIdentifier(field)) return 0;
    const isTelling = telling(field.name);
    if (isTelling !== undefined) return isTelling;
    if (CREATED.test(plain(field.name))) return 3;
    if (isAddress(field)) return 6;
    return field.required ? 4 : 5;
  };
  const shown = fields.filter((field) => isIdentifier(field) || isSimple(field.schema));
  const ranked = isOrdered ? [...shown.filter((field) => !isAddress(field)), ...shown.filter(isAddress)] : shown.map((field) => [rankOf(field), field] as const).sort(([a], [b]) => a - b).map(([, field]) => field);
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
  const names = (resource.fields.length > 0 ? resource.fields.map((field) => field.name) : Object.keys(record)).filter((name) => typeof record?.[name] === 'string' && record[name] !== '');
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
