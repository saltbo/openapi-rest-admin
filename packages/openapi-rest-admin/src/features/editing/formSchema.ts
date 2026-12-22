import type { RJSFSchema, UiSchema } from '@rjsf/utils';
import type { ApiOperation, Resource, Schema } from '~/shared/api';

type Raw = Record<string, any>;

export interface FormDescription {
  schema: RJSFSchema;
  uiSchema: UiSchema;
  fields: string[];
}

interface FormOptions {
  fixed?: string[];
}

const LONG_TEXT = ['description', 'content', 'body', 'text', 'notes', 'note', 'comment', 'message', 'bio', 'summary'];

export function describeForm(operation: ApiOperation, resource: Resource, { fixed = [] }: FormOptions = {}): FormDescription {
  const form = operation.requestBody?.form;
  if (!form) return { schema: { type: 'object', properties: {} }, uiSchema: {}, fields: [] };
  if (!form.properties) return { schema: writeSchema(form), uiSchema: describeField('', form), fields: [] };

  const all = Object.entries(form.properties as Record<string, Schema>);
  const shown = inOrder(all.filter(([name, field]) => !field.readOnly && !resource.hiddenFields.includes(name)), resource);
  const names = shown.map(([name]) => name);
  const { schema, uiSchema } = writeObject(form, shown);
  for (const name of names.filter((candidate) => fixed.includes(candidate))) uiSchema[name] = { ...uiSchema[name], 'ui:readonly': true };
  uiSchema['ui:globalOptions'] = { enableOptionalDataFieldForType: ['object', 'array'] };
  return { schema, uiSchema, fields: names };
}

export function describesNoFields({ schema, fields }: FormDescription): boolean {
  return fields.length === 0 && schema.type === 'object' && !schema.additionalProperties && !schema.oneOf && !schema.anyOf;
}

export function acceptedPart(operation: ApiOperation, record: Raw): Raw {
  const form = operation.requestBody?.form;
  return form?.properties ? (writablePart(record, form) as Raw) : record;
}

export function changedPart(operation: ApiOperation, before: Raw, after: Raw): Raw {
  const cleared = operation.requestBody?.mediaType.startsWith('application/x-www-form-urlencoded') ? '' : null;
  const names = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changed = [...names].filter((name) => JSON.stringify(before[name]) !== JSON.stringify(after[name]));
  return Object.fromEntries(changed.map((name) => [name, after[name] === undefined ? cleared : after[name]]));
}

function writablePart(value: unknown, schema: Schema): unknown {
  if (Array.isArray(value)) return value.map((item) => writablePart(item, ((schema as Raw).items ?? {}) as Schema));
  if (typeof value !== 'object' || value === null || !schema.properties) return value;
  const properties = schema.properties as Record<string, Schema>;
  const isWritable = (name: string, inner: unknown) => {
    const field = properties[name];
    if (!field) return Boolean(schema.additionalProperties);
    return !field.readOnly && inner !== undefined && (inner !== null || Boolean(field.nullable) || isUndescribed(field));
  };
  return Object.fromEntries(
    Object.entries(value)
      .filter(([name, inner]) => isWritable(name, inner))
      .map(([name, inner]) => [name, writablePart(inner, properties[name] ?? {})]),
  );
}

function inOrder(fields: [string, Schema][], { fields: shown, schema }: Resource): [string, Schema][] {
  const isOrdered = shown.some(({ name }) => 'x-order' in (schema.properties?.[name] ?? {}));
  const placeOf = ([name, field]: [string, Schema]) => {
    const place = shown.findIndex((candidate) => candidate.name === name);
    if (isOrdered) return place < 0 ? shown.length : place;
    return Number((field as Raw)['x-order'] ?? 0);
  };
  return [...fields].sort((a, b) => placeOf(a) - placeOf(b));
}

function writeObject(source: Schema, fields: [string, Schema][]): { schema: RJSFSchema; uiSchema: UiSchema } {
  const names = fields.map(([name]) => name);
  const schema = {
    ...writeKeywords(source),
    type: 'object',
    properties: Object.fromEntries(fields.map(([name, field]) => [name, writeSchema(field, name)])),
    required: (source.required ?? []).filter((name) => names.includes(name)),
  } as RJSFSchema;
  delete schema.title;
  delete schema.description;
  return { schema, uiSchema: Object.fromEntries(fields.map(([name, field]) => [name, describeField(name, field)])) };
}

function writeSchema(source: Schema, name?: string): RJSFSchema {
  const nullable = source.nullable && source.type;
  const base: Raw = writeKeywords(source);
  if (name) base.title = name;
  if (isUndescribed(source)) {
    delete base.type;
    return base;
  }
  if (source.properties) {
    const writable = Object.entries(source.properties as Record<string, Schema>).filter(([, field]) => !field.readOnly);
    base.properties = Object.fromEntries(writable.map(([key, field]) => [key, writeSchema(field, key)]));
    base.required = (source.required ?? []).filter((key) => writable.some(([other]) => other === key));
  }
  if (source.type === 'array') base.items = writeSchema((source.items ?? {}) as Schema);
  if (typeof source.additionalProperties === 'object') base.additionalProperties = writeSchema(source.additionalProperties as Schema);
  else if (source.additionalProperties !== true) delete base.additionalProperties;
  for (const keyword of ['anyOf', 'oneOf'] as const) {
    if (source[keyword]) base[keyword] = (source[keyword] as Schema[]).map((variant) => ({ title: variant.title ?? variant.type, ...writeSchema(variant) }));
  }
  if (nullable) base.type = [source.type, 'null'];
  if (nullable && base.enum && !base.enum.includes(null)) base.enum = [...base.enum, null];
  return base as RJSFSchema;
}

function writeKeywords(source: Schema): Raw {
  const { nullable: _, example: __, xml: ___, externalDocs: ____, deprecated: _____, ...keywords } = source as Raw;
  for (const [limit, flag] of [['minimum', 'exclusiveMinimum'], ['maximum', 'exclusiveMaximum']]) {
    if (keywords[flag] === true) {
      keywords[flag] = keywords[limit];
      delete keywords[limit];
    } else if (keywords[flag] === false) delete keywords[flag];
  }
  if (keywords.format && !KNOWN_FORMATS.includes(keywords.format)) delete keywords.format;
  if (keywords.pattern && !isPattern(keywords.pattern)) delete keywords.pattern;
  return keywords;
}

const KNOWN_FORMATS = ['date', 'date-time', 'time', 'email', 'uri', 'uuid', 'ipv4', 'ipv6', 'hostname', 'password', 'binary', 'byte'];

function isPattern(pattern: string): boolean {
  try {
    new RegExp(pattern, 'u');
    return true;
  } catch {
    return false;
  }
}

function describeField(name: string, source: Schema): UiSchema {
  const ui: UiSchema = {};
  if (isUndescribed(source)) return { 'ui:field': 'JsonField' };
  if (source.format === 'password') ui['ui:widget'] = 'password';
  else if (source.format === 'binary') ui['ui:widget'] = 'BinaryWidget';
  else if (source.type === 'string' && !source.enum && !source.format && ((source.maxLength ?? 0) > 200 || LONG_TEXT.includes(name.toLowerCase()))) {
    ui['ui:widget'] = 'textarea';
  }
  if (source.properties) {
    for (const [key, field] of Object.entries(source.properties as Record<string, Schema>)) ui[key] = describeField(key, field);
  }
  if (typeof source.additionalProperties === 'object') ui.additionalProperties = describeField('', source.additionalProperties as Schema);
  for (const keyword of ['anyOf', 'oneOf'] as const) {
    if (source[keyword]) ui[keyword] = source[keyword].map((variant) => describeField(name, variant as Schema));
  }
  if (source.type === 'array' && source.items) ui.items = describeField('', source.items as Schema);
  return ui;
}

function isUndescribed(source: Schema): boolean {
  if (source.enum || source.anyOf || source.oneOf) return false;
  if (!source.type) return !source.properties;
  if (source.type === 'array') return !source.items;
  return source.type === 'object' && !source.properties && !source.additionalProperties;
}
