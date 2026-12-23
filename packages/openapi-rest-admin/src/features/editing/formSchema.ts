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
  required?: string[][];
}

export const VARIANT = 'x-variant';

const LONG_TEXT_LENGTH = 1000;
const LONGEST_NAME = 60;
const LONG_TEXT = ['description', 'content', 'body', 'text', 'notes', 'note', 'comment', 'message', 'bio', 'summary'];

export function describeForm(operation: ApiOperation, resource: Resource | undefined, { fixed = [], required = [] }: FormOptions = {}): FormDescription {
  const form = operation.requestBody?.form;
  if (!form) return { schema: { type: 'object', properties: {} }, uiSchema: {}, fields: [] };
  if (!form.properties) return { schema: writeSchema(form), uiSchema: describeField('content', form), fields: [] };

  const all = Object.entries(form.properties as Record<string, Schema>);
  const shown = inOrder(all.filter(([name, field]) => !field.readOnly && !resource?.hiddenFields.includes(name)), resource);
  const names = shown.map(([name]) => name);
  const { schema, uiSchema } = writeObject(form, shown);
  for (const name of names.filter((candidate) => fixed.includes(candidate))) uiSchema[name] = { ...uiSchema[name], 'ui:readonly': true };
  uiSchema['ui:globalOptions'] = { enableOptionalDataFieldForType: ['object', 'array'] };
  for (const place of required) require(schema, place);
  return { schema, uiSchema, fields: names };
}

function require(form: RJSFSchema, [name, ...rest]: string[]): void {
  const field = form.properties?.[name] as RJSFSchema | undefined;
  if (!field) return;
  form.required = [...new Set([...(form.required ?? []), name])];
  if (rest.length === 0) return;
  require(field, rest);
  const needed = (field.required ?? []).map((key) => [key, field.properties?.[key]] as const);
  field.properties = { ...Object.fromEntries(needed), ...field.properties } as RJSFSchema['properties'];
}

export function describesNoFields({ schema, fields }: FormDescription): boolean {
  return fields.length === 0 && schema.type === 'object' && !schema.additionalProperties && !schema.oneOf && !schema.anyOf;
}

export function acceptedPart(operation: ApiOperation, record: Raw): { values: Raw; unfit: string[] } {
  const form = operation.requestBody?.form;
  if (!form?.properties) return { values: record, unfit: [] };
  const unfit = new Set<string>();
  const values = writablePart(record, form, { path: [], unfit }) as Raw;
  return { values, unfit: [...unfit] };
}

export function changedPart(operation: ApiOperation, before: Raw, after: Raw): Raw {
  const cleared = operation.requestBody?.mediaType.startsWith('application/x-www-form-urlencoded') ? '' : null;
  const names = new Set([...Object.keys(before), ...Object.keys(after)]);
  const changed = [...names].filter((name) => JSON.stringify(before[name]) !== JSON.stringify(after[name]));
  return Object.fromEntries(changed.map((name) => [name, after[name] === undefined ? cleared : after[name]]));
}

interface Position {
  path: string[];
  unfit: Set<string>;
}

function writablePart(read: unknown, schema: Schema, position: Position): unknown {
  const value = switchedValue(read, schema);
  if (!fits(value, schema)) {
    position.unfit.add(position.path.join('.'));
    return undefined;
  }
  if (typeof value !== 'object' || value === null) return value;
  const variant = closestVariant(value, schema);
  if (variant) return writablePart(value, variant, position);
  if (Array.isArray(value)) {
    const items = ((schema as Raw).items ?? {}) as Schema;
    const written = value.map((item) => writablePart(item, items, position));
    if (written.some((item) => lacksRequired(item, items))) position.unfit.add(position.path.join('.'));
    return position.unfit.has(position.path.join('.')) ? undefined : written;
  }
  const others = typeof schema.additionalProperties === 'object' ? (schema.additionalProperties as Schema) : undefined;
  if (!schema.properties && !others) return value;
  const properties = (schema.properties ?? {}) as Record<string, Schema>;
  const isWritable = (name: string, inner: unknown) => {
    const field = properties[name] ?? others;
    if (!field) return Boolean(schema.additionalProperties);
    return !field.readOnly && inner !== undefined && (inner !== null || acceptsNull(field) || isUndescribed(field));
  };
  return Object.fromEntries(
    Object.entries(value)
      .filter(([name, inner]) => isWritable(name, inner))
      .map(([name, inner]) => [name, writablePart(inner, properties[name] ?? others ?? {}, { ...position, path: [...position.path, name] })])
      .filter(([, inner]) => inner !== undefined),
  );
}

function lacksRequired(item: unknown, { required = [], properties = {} }: Schema): boolean {
  return isGroup(item) && required.some((name) => !(name in item) && !(properties[name] as Schema | undefined)?.readOnly);
}

function switchedValue(value: unknown, schema: Schema): unknown {
  if (schema.type !== 'boolean' || !isGroup(value)) return value;
  const switches = Object.values(value).filter((inner) => typeof inner === 'boolean');
  return switches.length === 1 ? switches[0] : value;
}

function fits(value: unknown, schema: Schema): boolean {
  if (value === null || value === undefined) return true;
  const variants = variantsIn(schema);
  if (!schema.type && variants.length > 0) return variants.some((variant) => fits(value, variant));
  if (!schema.type) return true;
  if (Array.isArray(value)) return schema.type === 'array';
  return isGroup(value) === (schema.type === 'object') && schema.type !== 'array';
}

const isGroup = (value: unknown): value is object => typeof value === 'object' && value !== null && !Array.isArray(value);

function closestVariant(value: object, schema: Schema): Schema | undefined {
  if (schema.properties) return undefined;
  const type = Array.isArray(value) ? 'array' : 'object';
  const variants = variantsIn(schema).filter((variant) => variant.type === type);
  const known = (variant: Schema) => Object.keys(value).filter((name) => name in (variant.properties ?? {})).length;
  return variants.sort((a, b) => known(b) - known(a))[0];
}

function inOrder(fields: [string, Schema][], { fields: shown = [], schema = {} }: Partial<Resource> = {}): [string, Schema][] {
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

function writeSchema(declared: Schema, name?: string): RJSFSchema {
  const source = simplified(declared);
  const nullable = acceptsNull(source);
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
    if (writable.length === 0) delete base.properties;
  }
  if (source.format === 'binary') base.type = ['string', 'object'];
  if (source.type === 'array') base.items = writeSchema((source.items ?? {}) as Schema);
  if (typeof source.additionalProperties === 'object') base.additionalProperties = writeSchema(source.additionalProperties as Schema);
  else if (source.additionalProperties !== true) delete base.additionalProperties;
  delete base.oneOf;
  for (const { keyword, variants } of choicesIn(source)) base[keyword] = writeVariants(source, variants, name);
  if (nullable && source.type) base.type = [source.type, 'null'];
  if (nullable && base.enum && !base.enum.includes(null)) base.enum = [...base.enum, null];
  return base as RJSFSchema;
}

function writeVariants(source: Schema, variants: Schema[], name = ''): RJSFSchema[] {
  const names = [
    variants.map(({ title }) => title),
    variants.map(({ enum: choices }) => (choices?.length === 1 ? String(choices[0]) : undefined)),
    variants.map(({ type, enum: choices }) => (choices?.length === 1 ? undefined : (type as string | undefined))),
    variants.map(({ description }) => (description && description.length <= LONGEST_NAME ? description : undefined)),
  ];
  const nameAt = (place: number) => names.find((given) => given[place] && given.filter((other) => other === given[place]).length === 1)?.[place];
  const holdsMore = variants.every((variant) => variant.type === 'object' || variant.type === 'array');
  const labelledInside = source.type !== 'object' && source.type !== 'array';
  return variants.map((variant, index) => ({
    ...writeSchema(variant),
    title: nameAt(index),
    ...(labelledInside && { [VARIANT]: holdsMore ? name : '' }),
  }));
}

const variantsIn = ({ anyOf, oneOf }: Schema) => variantsOf([...(anyOf ?? []), ...(oneOf ?? [])] as Schema[]);

const acceptsNull = (source: Schema): boolean => Boolean(source.nullable) || (!source.type && variantsIn(source).some(acceptsNull));

function choicesIn(source: Schema): { keyword: 'anyOf' | 'oneOf'; variants: Schema[] }[] {
  const nullable = acceptsNull(source);
  return (['anyOf', 'oneOf'] as const).flatMap((keyword) => {
    if (!source[keyword]) return [];
    const variants = variantsOf(source[keyword] as Schema[]);
    if (!nullable) return [{ keyword, variants }];
    return [{ keyword: source.anyOf ? keyword : 'anyOf', variants: variants.map((variant) => ({ ...variant, nullable: true })) }];
  });
}

function simplified(source: Schema): Schema {
  if (source.enum && !source.type) {
    const types = [...new Set(source.enum.filter((value) => value !== null).map((value) => typeof value))];
    return types.length === 1 && ['string', 'number', 'boolean'].includes(types[0]) ? ({ ...source, type: types[0] } as Schema) : source;
  }
  const { anyOf, oneOf, ...rest } = source as Raw;
  if (!(anyOf ?? oneOf) || (anyOf && oneOf) || rest.type || rest.properties) return source;
  const variants = variantsOf(anyOf ?? oneOf);
  if (variants.length === 1) return simplified({ ...variants[0], ...rest });
  const isChoice = variants.every((variant) => variant.enum && variant.type === variants[0].type);
  return isChoice ? simplified({ ...rest, type: variants[0].type, enum: [...new Set(variants.flatMap((variant) => variant.enum!))] } as Schema) : source;
}

function variantsOf(variants: Schema[]): Schema[] {
  const flat = variants.flatMap((variant) => {
    const { anyOf, oneOf, title: _, description: __, ...rest } = variant as Raw;
    const inner = anyOf ?? oneOf;
    return inner && Object.keys(rest).length === 0 ? variantsOf(inner) : [variant];
  });
  return [...new Map(flat.map((variant) => [JSON.stringify({ ...variant, title: undefined, description: undefined }), variant])).values()];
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

function describeField(name: string, declared: Schema): UiSchema {
  const source = simplified(declared);
  const ui: UiSchema = {};
  if (isUndescribed(source)) return { 'ui:field': 'JsonField' };
  if (acceptsNull(source)) ui['ui:emptyValue'] = null;
  if (source.type === 'boolean') ui['ui:widget'] = 'CheckboxWidget';
  else if (source.format === 'password') ui['ui:widget'] = 'password';
  else if (source.format === 'binary') ui['ui:widget'] = 'BinaryWidget';
  else if (source.type === 'string' && !source.enum && !source.format && ((source.maxLength ?? 0) >= LONG_TEXT_LENGTH || LONG_TEXT.includes(name.toLowerCase()))) {
    ui['ui:widget'] = 'textarea';
  }
  if (source.properties) {
    for (const [key, field] of Object.entries(source.properties as Record<string, Schema>)) ui[key] = describeField(key, field);
  }
  if (typeof source.additionalProperties === 'object') ui.additionalProperties = describeField('', source.additionalProperties as Schema);
  for (const { keyword, variants } of choicesIn(source)) ui[keyword] = variants.map((variant) => describeField(name, variant));
  if (source.type === 'array' && source.items) ui.items = describeField('', source.items as Schema);
  return ui;
}

function isUndescribed(source: Schema): boolean {
  if (source.enum || source.anyOf || source.oneOf) return false;
  if (!source.type) return !source.properties;
  if (source.type === 'array') return !source.items;
  return source.type === 'object' && !source.properties && !source.additionalProperties;
}
