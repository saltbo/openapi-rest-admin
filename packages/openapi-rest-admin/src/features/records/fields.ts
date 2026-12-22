import type { RecordField, Resource, Schema } from '~/shared/api';

const NAMING = ['displayname', 'name', 'title', 'label', 'subject', 'fullname', 'username', 'login', 'email'];
const STATE = ['status', 'state', 'type', 'kind', 'enabled', 'active'];
const MOST_COLUMNS = 8;

const plain = (name: string) => name.toLowerCase().replace(/[^a-z0-9]/g, '');

export function columnsOf(resource: Resource): RecordField[] {
  const { fields, identifier } = resource;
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
  return (ranked.length > 0 ? ranked : fields).slice(0, MOST_COLUMNS);
}

export function nameOf(resource: Resource, record: Record<string, unknown>): string | undefined {
  const names = resource.fields.map((field) => field.name).filter((name) => typeof record?.[name] === 'string' && record[name] !== '');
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
