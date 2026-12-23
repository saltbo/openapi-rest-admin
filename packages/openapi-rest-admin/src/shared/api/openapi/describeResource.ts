import type { FieldPlace, PaginationRule } from '../../../../adapter.d.ts';
import { type AdapterRules, type Declaration, namesOf } from './AdapterRules';
import type { Address } from './addresses';
import { identifyRecords } from './identifier';
import { countsFromZero, findMore, readPagination } from './pagination';
import type { SchemaReader } from './SchemaReader';
import type { ApiOperation, ApiParameter, ContentForm, Identifier, Operations, Pagination, Resource, ResourceKind, Schema, SchemaSource } from './types';

const EXPANDED_LEVELS = 3;

export interface Place {
  resource: Resource;
  address: Address;
  record: Schema;
  recordsAreListed: boolean;
}

export interface Description {
  id: string;
  kind: ResourceKind;
  name: string;
  title: string;
  address: Address;
  source: SchemaSource;
  operations: Operations;
  parameter?: ApiParameter;
  declaration?: Declaration;
  listAt?: string[];
  recordAt?: string[];
  recordsAreListed?: boolean;
  valueField?: string;
  content?: ContentForm;
}

export function describeResource(description: Description, reader: SchemaReader, rules: AdapterRules): Place {
  const { id, kind, name, title, address, source, operations, parameter, declaration, listAt = [], recordAt = null, recordsAreListed = false, valueField, content } = description;
  const settings = rules.settingsOf(id);
  const { defaults } = rules;
  const record = reader.readRecord(source);
  const allFields = reader.fieldsOf(record);
  const known = allFields.map((field) => field.name);
  const first = rules.chooseNames(settings.fields.order, defaults.fields.order, known);
  const hidden = rules.chooseNames(settings.fields.hide, defaults.fields.hide, known);
  const shown = [...new Set([...first, ...known])].filter((field) => !hidden.includes(field));
  const columns = kind === 'records' ? rules.choosePlaces(settings.fields.columns, defaults.fields.columns, (place) => schemaAt(reader, source, place) !== undefined) : [];
  let expanded: Schema | undefined;
  const resource: Resource = {
    id,
    kind,
    name,
    title: settings.title?.value ?? title,
    parent: null,
    children: [],
    missingParameters: [],
    tags: [],
    operations: { ...declaration?.named, ...operations },
    query: {},
    actions: [...(declaration?.actions ?? [])],
    recordAddress: null,
    fields: shown.map((field) => allFields[known.indexOf(field)]),
    hiddenFields: hidden,
    ...(columns.length > 0 && { columns }),
    get schema() {
      return (expanded ??= arrange(reader.expandRecord(source, EXPANDED_LEVELS), shown, first.length > 0));
    },
    identifier: kind !== 'records' ? onlyOne(id, rules) : identify(id, { reader, rules, source, name, parameter }),
    listAt,
    recordAt,
    pagination: pageList(id, operations.list, reader, rules),
    ...(valueField !== undefined && { valueField }),
    ...(content && { content }),
  };
  return { resource, address, record, recordsAreListed };
}

const ONLY_ONE: Identifier = { recognized: false, reason: 'single-object', message: 'There is only one at this address, so nothing has to tell it from others.' };

function onlyOne(id: string, rules: AdapterRules): Identifier {
  const rule = rules.settingsOf(id).identifier;
  if (rule) rules.skip(rule.at, 'This resource is a single object, which needs no identifier.');
  return ONLY_ONE;
}

interface Identified {
  reader: SchemaReader;
  rules: AdapterRules;
  source: SchemaSource;
  name: string;
  parameter?: ApiParameter;
}

function identify(id: string, { reader, rules, source, name, parameter }: Identified): Identifier {
  const place = (at: FieldPlace) => identifierAtPlace(reader, source, at, parameter);
  return rules.choose(rules.settingsOf(id).identifier, rules.defaults.identifier, place) ?? identifyRecords(reader, reader.readRecord(source), name, parameter);
}

function pageList(id: string, list: ApiOperation | undefined, reader: SchemaReader, rules: AdapterRules): Pagination {
  const { pagination, listAt } = rules.settingsOf(id);
  if (list) return rules.choose(pagination, rules.defaults.pagination, (rule) => paginationByRule(reader, list, rule)) ?? readPagination(reader, list);
  for (const rule of [pagination, listAt]) if (rule) rules.skip(rule.at, 'This resource has no list.');
  return { style: 'none' };
}

export const quoted = (names: string[]) => (names.length === 0 ? 'the top' : `"${names.join('.')}"`);

export function sourceAt(reader: SchemaReader, source: SchemaSource, names: string[]): SchemaSource | undefined {
  return names.reduce<SchemaSource | undefined>((current, name) => current && reader.readRecord(current).properties?.[name], source);
}

export function schemaAt(reader: SchemaReader, source: SchemaSource, names: string[]): Schema | undefined {
  const found = sourceAt(reader, source, names);
  return found && reader.read(found);
}

function identifierAtPlace(reader: SchemaReader, record: SchemaSource, place: FieldPlace, parameter: ApiParameter | undefined): Identifier | string {
  const at = namesOf(place);
  if (!schemaAt(reader, record, at)) return `The record has no field ${quoted(at)}.`;
  return { recognized: true, at, parameter: parameter?.name ?? at.at(-1)! };
}

function paginationByRule(reader: SchemaReader, list: ApiOperation, rule: PaginationRule): Pagination | string {
  const { totalAt, nextAt, ...parameters } = rule;
  const queries = list.parameters.filter((parameter) => parameter.in === 'query').map((parameter) => parameter.name);
  for (const name of [rule.parameter, rule.sizeParameter]) {
    if (name !== undefined && !queries.includes(name)) return `The list has no query parameter "${name}".`;
  }
  const places = Object.entries({ totalAt, nextAt }).flatMap(([name, place]) => (place === undefined ? [] : [[name, namesOf(place)] as const]));
  for (const [, at] of places) {
    if (!schemaAt(reader, list.response!.schema, at)) return `The response has nothing at ${quoted(at)}.`;
  }
  const moreAt = findMore(reader, list);
  return {
    ...parameters,
    ...Object.fromEntries(places),
    ...(moreAt && { moreAt }),
    ...(rule.style === 'page' && countsFromZero(list, rule.parameter!) && { startsAtZero: true }),
    isDeclared: true,
  } as Pagination;
}

function arrange(schema: Schema, shown: string[], ordered: boolean): Schema {
  const { properties = {}, required, ...rest } = schema;
  if (!ordered && shown.length === Object.keys(properties).length) return schema;
  const place = (field: string, index: number) => ({ ...properties[field], ...(ordered && { 'x-order': index }) }) as Schema;
  return {
    ...rest,
    properties: Object.fromEntries(shown.map((field, index) => [field, place(field, index)])),
    ...(required && { required: required.filter((field) => shown.includes(field)) }),
  };
}
