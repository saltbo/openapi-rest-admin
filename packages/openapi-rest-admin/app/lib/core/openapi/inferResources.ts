import { type Address, collectionKeyOf, endsInParameter, parseAddress } from './addresses';
import { identifyRecords } from './identifier';
import { findList, findRecord, isListOf } from './listShape';
import { readPagination } from './pagination';
import type { SchemaReader } from './SchemaReader';
import type { ApiOperation, ApiParameter, OperationRole, Resource, ResourceMap, Schema, UnassignedReason } from './types';

const EXPANDED_LEVELS = 3;
const CONVENTIONAL_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const RECORD_ROLES: Record<string, OperationRole> = { GET: 'read', PUT: 'replace', PATCH: 'update', DELETE: 'delete' };

interface Located {
  operation: ApiOperation;
  address: Address;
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

export function inferResources(operations: ApiOperation[], reader: SchemaReader): ResourceMap {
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

  for (const { operation, address } of located) {
    if (operation.method !== 'GET' || endsInParameter(address) || collections.has(address.key)) continue;
    const result = readCollection(operation, address, parameters.get(address.key), recordAddresses, reader);
    if ('reason' in result) refusals.set(address.key, result);
    else collections.set(address.key, result);
  }

  const unassigned = located.flatMap(({ operation, address }) => {
    const refusal = assign(operation, address, collections, refusals, recordAddresses);
    return refusal ? [{ operation, ...refusal }] : [];
  });

  for (const { resource, address, record } of collections.values()) {
    const { read } = resource.operations;
    resource.tags = [...new Set(Object.values(resource.operations).flatMap((operation) => operation.tags))];
    if (read?.response) {
      const field = resource.identifier.recognized ? resource.identifier.at[0] : undefined;
      resource.recordAt = findRecord(reader, read.response.schema, record, resource.name, field);
    }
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
  return { resources: [...collections.values()].map(({ resource }) => resource), unassigned };
}

function findRecordParameters(located: Located[]): Map<string, ApiParameter> {
  const found = new Map<string, ApiParameter>();
  const byLength = [...located].sort((a, b) => a.address.segments.length - b.address.segments.length);
  for (const { operation, address } of byLength) {
    address.parameters.forEach((name, index) => {
      const key = collectionKeyOf(address, index);
      if (name === null || found.has(key) || address.parameters[index + 1]) return;
      const declared = operation.parameters.find((parameter) => parameter.in === 'path' && parameter.name === name);
      found.set(key, declared ?? { name, in: 'path', required: true, schema: {} });
    });
  }
  return found;
}

function readCollection(
  list: ApiOperation,
  address: Address,
  parameter: ApiParameter | undefined,
  recordAddresses: Map<string, ApiOperation | null>,
  reader: SchemaReader,
): Collection | Refusal {
  const name = address.segments.findLast((_, index) => address.parameters[index] === null) || list.path;
  const response = list.response && reader.readRecord(list.response.schema);
  if (!response || Object.keys(response).length === 0) {
    return { reason: 'response-not-described', message: 'The document does not describe a JSON response.' };
  }
  const shape = findList(reader, list.response!.schema, name, recordAddresses.has(address.key));
  if (!shape.found) return shape;

  const record = reader.readRecord(shape.record);
  const fields = reader.fieldsOf(record);
  if (fields.length === 0) {
    return { reason: 'records-without-fields', message: `The document names no fields for the records of ${name}.` };
  }
  const read = recordAddresses.get(address.key)?.response;
  const recordsAreListed = read !== undefined && isListOf(reader, read.schema, record, name);
  let expanded: Schema | undefined;
  const resource: Resource = {
    id: list.path,
    name,
    parent: null,
    children: [],
    missingParameters: [],
    tags: [],
    operations: { list },
    fields,
    get schema() {
      return (expanded ??= reader.expandRecord(shape.record, EXPANDED_LEVELS));
    },
    identifier: identifyRecords(reader, record, name, recordsAreListed ? undefined : parameter),
    listAt: shape.at,
    recordAt: null,
    pagination: readPagination(reader, list),
  };
  return { resource, address, record, recordsAreListed };
}

function assign(
  operation: ApiOperation,
  address: Address,
  collections: Map<string, Collection>,
  refusals: Map<string, Refusal>,
  recordAddresses: Map<string, ApiOperation | null>,
): Refusal | null {
  const { method } = operation;
  if (!CONVENTIONAL_METHODS.includes(method)) {
    return { reason: 'method-outside-conventions', message: `${method} is not one of the methods that act on a resource.` };
  }
  const isRecordAddress = endsInParameter(address);
  const collectionKey = isRecordAddress ? baseKeyOf(address) : address.key;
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
  if (isRecordAddress && method === 'POST') {
    return { reason: 'posts-to-a-record', message: 'POST on a record can change it or start an action, and the document does not say which.' };
  }
  const role = isRecordAddress ? RECORD_ROLES[method] : method === 'POST' ? 'create' : 'list';
  if (operations[role]) {
    return { reason: 'address-already-taken', message: `${operations[role].path} already has the ${role} operation of this resource.` };
  }
  operations[role] = operation;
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
  return {
    reason: 'neither-collection-nor-record',
    message: 'The address has no list and no records under it, so the operation belongs to no resource.',
  };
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
