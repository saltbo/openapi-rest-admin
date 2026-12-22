import type { RecordField, Resource, Schema } from '~/shared/api';

const NAMING = ['displayname', 'name', 'title', 'label', 'subject', 'fullname', 'username', 'login', 'email'];
const STATE = ['status', 'state', 'type', 'kind', 'enabled', 'active'];
const MOST_COLUMNS = 8;

const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

export type Column = Pick<RecordField, 'schema'> & { name: string; at: string[] };

export function columnsOf(resource: Resource, records: Record<string, unknown>[] = []): Column[] {
  const { identifier } = resource;
  const fields = resource.fields.length > 0 ? resource.fields : fieldsFoundIn(records);
  const isIdentifier = ({ name }: RecordField) => identifier.recognized && identifier.at.length === 1 && identifier.at[0] === name;
  const isOrdered = '0' in fields && 'x-order' in (resource.schema.properties?.[fields[0].name] ?? {});
  const rankOf = (field: RecordField) => {
    if (isIdentifier(field)) return 0;
    if (NAMING.includes(plain(field.name))) return 1;
    if (STATE.includes(plain(field.name))) return 2;
    return field.required ? 3 : 4;
  };
  const shown = fields.filter((field) => isIdentifier(field) || isSimple(field.schema));
  const ranked = isOrdered ? shown : shown.map((field) => [rankOf(field), field] as const).sort(([a], [b]) => a - b).map(([, field]) => field);
  const inside = identifierInside(resource);
  const own = ranked.length > 0 || inside ? ranked : fields;
  return [...(inside ? [inside] : []), ...own.map(({ name, schema }) => ({ name, schema, at: [name] }))].slice(0, MOST_COLUMNS);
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
  if (!identifier.recognized || identifier.at.length < 2) return undefined;
  const { at } = identifier;
  const described = at.reduce<Schema | undefined>((node, field) => node?.properties?.[field] as Schema | undefined, schema);
  return { name: at.join('.'), schema: described ?? { type: 'string' }, at };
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
