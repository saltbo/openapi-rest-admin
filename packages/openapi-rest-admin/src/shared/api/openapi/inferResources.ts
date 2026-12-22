import type { FieldPlace, PaginationRule } from '../../../../adapter.d.ts';
import { titleOf } from '~/shared/lib/names';
import type { Adaptation } from './adapter';
import { AdapterRules, type Declaration } from './AdapterRules';
import { type Address, collectionKeyOf, endsInParameter, parseAddress, recordParametersOf } from './addresses';
import { identifyRecords } from './identifier';
import { findList, findRecord, isListOf } from './listShape';
import { countsFromZero, findMore, readPagination } from './pagination';
import type { SchemaReader } from './SchemaReader';
import type { ApiOperation, ApiParameter, Identifier, OperationRole, Pagination, Resource, ResourceMap, Schema, SchemaSource, UnassignedReason } from './types';

const EXPANDED_LEVELS = 3;
const CONVENTIONAL_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const RECORD_ROLES: Record<string, OperationRole> = { GET: 'read', PUT: 'replace', PATCH: 'update', DELETE: 'delete' };

interface Located {
  operation: ApiOperation;
  address: Address;
}

interface Candidate {
  id: string;
  list: ApiOperation;
  address: Address;
  parameter: ApiParameter | undefined;
  declaration?: Declaration;
}

interface Collection {
  resource: Resource;
  address: Address;
  record: Schema;
  recordsAreListed: boolean;
}

interface Refusal {
  reason: UnassignedReason;
  message: string;
}

const NO_RESOURCE: Refusal = {
  reason: 'neither-collection-nor-record',
  message: 'The address has no list and no records under it, so the operation belongs to no resource.',
};

export function inferResources(operations: ApiOperation[], reader: SchemaReader, adaptation: Adaptation): ResourceMap {
  const rules = new AdapterRules(adaptation, operations);
  const located = operations.map((operation) => ({ operation, address: parseAddress(operation.path) }));
  const parameters = findRecordParameters(located);
  const recordAddresses = new Map<string, ApiOperation | null>();
  for (const { operation, address } of located) {
    if (!endsInParameter(address)) continue;
    const key = baseKeyOf(address);
    if (operation.method === 'GET' || !recordAddresses.has(key)) recordAddresses.set(key, operation.method === 'GET' ? operation : null);
  }
  const collections = new Map<string, Collection>();
  const refusals = new Map<string, Refusal>();

  for (const declaration of rules.declarations) {
    const { id, at, address, list, named } = declaration;
    const [ofRead, ...others] = [named.read, named.replace, named.update, named.delete].map((operation) => operation && recordParameterOf(id, operation));
    const parameter = ofRead ?? parameters.get(address.key) ?? others.find(Boolean);
    const result = readCollection({ id, list, address, parameter, declaration }, recordAddresses, reader, rules);
    if ('reason' in result) rules.report(at, result.message);
    else collections.set(address.key, result);
  }
  for (const { operation, address } of located) {
    if (operation.method !== 'GET' || endsInParameter(address) || collections.has(address.key)) continue;
    if (rules.hides(operation, address.key) || rules.isNamed(operation)) continue;
    const parameter = parameters.get(address.key);
    const result = readCollection({ id: operation.path, list: operation, address, parameter }, recordAddresses, reader, rules);
    if ('reason' in result) refusals.set(address.key, result);
    else collections.set(address.key, result);
  }

  const refused = new Map<ApiOperation, Refusal>();
  const postsToRecord = ({ operation, address }: Located) => operation.method === 'POST' && endsInParameter(address);
  for (const { operation, address } of [...located].sort((a, b) => Number(postsToRecord(a)) - Number(postsToRecord(b)))) {
    const refusal = assign(operation, address, collections, refusals, recordAddresses, rules);
    if (refusal) refused.set(operation, refusal);
  }
  const taken = Map.groupBy(located, ({ address }) => address.key);
  for (const { operation, address } of located) {
    if (refused.get(operation)?.reason !== 'neither-collection-nor-record' || taken.get(address.key)!.length > 1) continue;
    const refusal = assignAction(operation, address, collections, rules);
    if (refusal) refused.set(operation, refusal);
    else refused.delete(operation);
  }
  const unassigned = operations.flatMap((operation) => {
    const refusal = refused.get(operation);
    return refusal ? [{ operation, ...refusal }] : [];
  });

  for (const { resource, address, record } of collections.values()) {
    resource.tags = [...new Set(Object.values(resource.operations).flatMap((operation) => operation.tags))];
    resource.query = rules.queriesOf(resource.id, resource.operations);
    resource.recordAddress = recordAddressOf(resource, address);
    resource.recordAt = placeOfRecord(resource, record, reader, rules);
    const parentIndex = address.parameters.findLastIndex((parameter) => parameter !== null);
    const parent = parentIndex < 0 ? undefined : collections.get(collectionKeyOf(address, parentIndex));
    if (parent) {
      resource.parent = parent.resource;
      parent.resource.children.push(resource);
    }
  }
  for (const { resource, address } of collections.values()) {
    resource.missingParameters = missingParametersOf(resource, address);
  }
  rules.finish();
  const places = new Map(operations.map((operation, index) => [operation, index]));
  const placeOf = (resource: Resource) => places.get(resource.operations.list)!;
  const resources = [...collections.values()].map(({ resource }) => resource).sort((a, b) => placeOf(a) - placeOf(b));
  return { resources, unassigned };
}

function findRecordParameters(located: Located[]): Map<string, ApiParameter> {
  const found = new Map<string, ApiParameter>();
  const byLength = [...located].sort((a, b) => a.address.segments.length - b.address.segments.length);
  for (const { operation, address } of byLength) {
    address.parameters.forEach((name, index) => {
      const key = collectionKeyOf(address, index);
      if (name === null || found.has(key) || address.parameters[index + 1]) return;
      found.set(key, pathParameterOf(operation, name));
    });
  }
  return found;
}

function recordParameterOf(id: string, operation: ApiOperation): ApiParameter | undefined {
  const [name] = recordParametersOf(id, operation.path);
  return name === undefined ? undefined : pathParameterOf(operation, name);
}

function pathParameterOf(operation: ApiOperation, name: string): ApiParameter {
  const declared = operation.parameters.find((parameter) => parameter.in === 'path' && parameter.name === name);
  return declared ?? { name, in: 'path', required: true, schema: {} };
}

function readCollection(
  { id, list, address, parameter, declaration }: Candidate,
  recordAddresses: Map<string, ApiOperation | null>,
  reader: SchemaReader,
  rules: AdapterRules,
): Collection | Refusal {
  const name = address.segments.findLast((_, index) => address.parameters[index] === null) || id;
  const response = list.response && reader.readRecord(list.response.schema);
  if (!response || Object.keys(response).length === 0) {
    return { reason: 'response-not-described', message: 'The document does not describe a JSON response.' };
  }
  const settings = rules.settingsOf(id);
  const { defaults } = rules;
  const source = list.response!.schema;
  const declaredShape = rules.choose(settings.listAt, defaults.listAt, (place) => listAtPlace(reader, source, place));
  const hasRecordAddress = recordAddresses.has(address.key) || (declaration !== undefined && parameter !== undefined);
  const shape = declaredShape ?? findList(reader, source, name, hasRecordAddress);
  if (!shape.found) return shape;

  const record = reader.readRecord(shape.record);
  const allFields = reader.fieldsOf(record);
  if (allFields.length === 0) {
    return { reason: 'records-without-fields', message: `The document names no fields for the records of ${name}.` };
  }
  const read = recordAddresses.get(address.key)?.response;
  const recordsAreListed = read !== undefined && !declaration?.named.read && isListOf(reader, read.schema, record, name);
  const recordParameter = recordsAreListed ? undefined : parameter;
  const known = allFields.map((field) => field.name);
  const first = rules.chooseNames(settings.fields.order, defaults.fields.order, known);
  const hidden = rules.chooseNames(settings.fields.hide, defaults.fields.hide, known);
  const shown = [...new Set([...first, ...known])].filter((field) => !hidden.includes(field));
  let expanded: Schema | undefined;
  const resource: Resource = {
    id,
    name,
    parent: null,
    children: [],
    missingParameters: [],
    tags: [],
    operations: { ...declaration?.named, list },
    query: {},
    actions: [...(declaration?.actions ?? [])],
    recordAddress: null,
    fields: shown.map((field) => allFields[known.indexOf(field)]),
    hiddenFields: hidden,
    get schema() {
      return (expanded ??= arrange(reader.expandRecord(shape.record, EXPANDED_LEVELS), shown, first.length > 0));
    },
    identifier:
      rules.choose(settings.identifier, defaults.identifier, (place) => identifierAtPlace(reader, shape.record, place, recordParameter)) ??
      identifyRecords(reader, record, name, recordParameter),
    listAt: shape.at,
    recordAt: null,
    pagination:
      rules.choose(settings.pagination, defaults.pagination, (rule) => paginationByRule(reader, list, rule)) ?? readPagination(reader, list),
  };
  return { resource, address, record, recordsAreListed };
}

const namesOf = (place: FieldPlace): string[] => (typeof place === 'string' ? [place] : place);

const quoted = (names: string[]) => (names.length === 0 ? 'the top' : `"${names.join('.')}"`);

function schemaAt(reader: SchemaReader, source: SchemaSource, names: string[]): Schema | undefined {
  let current: SchemaSource | undefined = source;
  for (const name of names) {
    current = reader.readRecord(current).properties?.[name];
    if (current === undefined) return undefined;
  }
  return reader.read(current);
}

function listAtPlace(reader: SchemaReader, source: SchemaSource, place: FieldPlace) {
  const at = namesOf(place);
  const list = schemaAt(reader, source, at);
  if (list?.type !== 'array') return `The response has no list at ${quoted(at)}.`;
  return { found: true as const, at, record: list.items };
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

function recordAddressOf({ id, operations: { read } }: Resource, address: Address): string | null {
  if (!read) return null;
  const own = parseAddress(read.path);
  if (endsInParameter(own) && baseKeyOf(own) === address.key) return read.path;
  return `${id.replace(/\/$/, '')}/{${recordParametersOf(id, read.path)[0]}}`;
}

function placeOfRecord(resource: Resource, record: Schema, reader: SchemaReader, rules: AdapterRules): string[] | null {
  const source = resource.operations.read?.response?.schema;
  const place = rules.choose(rules.settingsOf(resource.id).recordAt, rules.defaults.recordAt, (declared) => {
    const at = namesOf(declared);
    if (!source) return 'The document does not describe what reading one record gives.';
    return schemaAt(reader, source, at) ? at : `The response has nothing at ${quoted(at)}.`;
  });
  if (place) return place;
  const field = resource.identifier.recognized ? resource.identifier.at[0] : undefined;
  return source ? findRecord(reader, source, record, resource.name, field) : null;
}

function assign(
  operation: ApiOperation,
  address: Address,
  collections: Map<string, Collection>,
  refusals: Map<string, Refusal>,
  recordAddresses: Map<string, ApiOperation | null>,
  rules: AdapterRules,
): Refusal | null {
  const { method } = operation;
  const isRecordAddress = endsInParameter(address);
  const collectionKey = isRecordAddress ? baseKeyOf(address) : address.key;
  if (rules.hides(operation, collectionKey)) return { reason: 'hidden', message: 'The adapter hides this resource.' };
  if (rules.isNamed(operation)) return null;
  if (!CONVENTIONAL_METHODS.includes(method)) {
    return { reason: 'method-outside-conventions', message: `${method} is not one of the methods that act on a resource.` };
  }
  const collection = collections.get(collectionKey);
  if (!collection) return refuseOutsideCollection(operation, collectionKey, isRecordAddress, refusals, recordAddresses);

  const { operations } = collection.resource;
  if (operations.list === operation) return null;
  if (!isRecordAddress && method !== 'GET' && method !== 'POST') {
    return { reason: 'acts-on-whole-collection', message: `${method} acts on all of ${collection.resource.name} at once, not on one record.` };
  }
  if (isRecordAddress && collection.recordsAreListed) {
    return { reason: 'not-a-record', message: 'The address gives a list, not one record.' };
  }
  const { postToRecord } = rules.defaults;
  if (isRecordAddress && method === 'POST' && !postToRecord) {
    return { reason: 'posts-to-a-record', message: 'POST on a record can change it or start an action, and the document does not say which.' };
  }
  const recordRole = method === 'POST' ? postToRecord?.value : RECORD_ROLES[method];
  const role = isRecordAddress ? recordRole! : method === 'POST' ? 'create' : 'list';
  if (rules.settingsOf(collection.resource.id).operations[role]?.value === null) {
    return { reason: 'left-out', message: `The adapter says that ${collection.resource.name} has no ${role} operation.` };
  }
  if (operations[role]) {
    return { reason: 'address-already-taken', message: `${operations[role].path} already has the ${role} operation of this resource.` };
  }
  if (isRecordAddress && method === 'POST') rules.fits(postToRecord!);
  operations[role] = operation;
  return null;
}

function assignAction(operation: ApiOperation, address: Address, collections: Map<string, Collection>, rules: AdapterRules): Refusal | null {
  const recordIndex = address.segments.length - 2;
  const collection = operation.method === 'POST' && address.parameters[recordIndex] ? collections.get(collectionKeyOf(address, recordIndex)) : undefined;
  if (!collection || collection.recordsAreListed) return NO_RESOURCE;
  const { resource } = collection;
  const name = address.segments.at(-1)!;
  const rule = rules.settingsOf(resource.id).actions[name];
  if (rule) rules.fits(rule);
  if (rule?.value === null || rule?.value.operation !== undefined) {
    return { reason: 'left-out', message: `The adapter says that ${resource.name} has no such action.` };
  }
  resource.actions.push({ name, title: rule?.value.title ?? titleOf(name), operation, query: rules.queryOf(operation, rule?.value.query, `${rule?.at}/query`), onRecord: true });
  return null;
}

function refuseOutsideCollection(
  operation: ApiOperation,
  collectionKey: string,
  isRecordAddress: boolean,
  refusals: Map<string, Refusal>,
  recordAddresses: Map<string, ApiOperation | null>,
): Refusal {
  const refusal = refusals.get(collectionKey);
  if (refusal && !isRecordAddress && operation.method === 'GET') return refusal;
  if (refusal) return { reason: 'list-not-recognized', message: `The list at this address is not recognized. ${refusal.message}` };
  if (isRecordAddress || recordAddresses.has(collectionKey)) {
    return { reason: 'no-list', message: 'The document has no operation that lists these records.' };
  }
  return NO_RESOURCE;
}

function missingParametersOf(resource: Resource, address: Address): string[] {
  if (resource.parent) {
    const parentAddress = parseAddress(resource.parent.id);
    return missingParametersOf(resource.parent, parentAddress);
  }
  return address.parameters.filter((parameter) => parameter !== null);
}

function baseKeyOf(address: Address): string {
  return collectionKeyOf(address, address.segments.length - 1);
}
