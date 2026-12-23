import type { Adaptation } from './adapter';
import { AdapterRules, namesOf } from './AdapterRules';
import { type Address, baseKeyOf, collectionKeyOf, endsInParameter, parametersIn, parseAddress, recordParametersOf } from './addresses';
import { type Place, quoted, schemaAt } from './describeResource';
import { findRecord } from './listShape';
import { isBareAddition, placeActions } from './placeActions';
import { type Located, PlaceFinder } from './PlaceFinder';
import type { SchemaReader } from './SchemaReader';
import type { ApiOperation, OperationRole, Refusal, Resource, ResourceMap } from './types';

const CONVENTIONAL_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'QUERY'];
const ROLES: Record<string, OperationRole> = { GET: 'read', PUT: 'replace', PATCH: 'update', DELETE: 'delete' };
const UNCLAIMED = 'unclaimed';

type Outcome = Refusal | typeof UNCLAIMED | null;

export function inferResources(operations: ApiOperation[], reader: SchemaReader, adaptation: Adaptation): ResourceMap {
  const rules = new AdapterRules(adaptation, operations);
  for (const operation of operations) {
    const headers = rules.headersOf(operation);
    if (headers) operation.headers = headers;
  }
  const leftOut = new Map(operations.flatMap((operation) => {
    const refusal = rules.leavesOut(operation);
    return refusal ? [[operation, refusal] as const] : [];
  }));
  const kept = operations.filter((operation) => !leftOut.has(operation));
  const located = kept.map((operation) => ({ operation, address: parseAddress(operation.path) }));
  const finder = new PlaceFinder(located, reader, rules);
  finder.find();
  const assigned = new OperationAssigner(located, finder, reader, rules).assign();
  const { groups, ...placed } = placeActions(assigned.unclaimed, located, finder.places, (key) => finder.hasRecords(key), rules);
  const refused = new Map([...assigned.refused, ...placed.refused]);
  const places = [...finder.places.values()];
  for (const { resource, address, record } of places) {
    resource.tags = [...new Set(Object.values(resource.operations).flatMap((operation) => operation.tags))];
    resource.query = rules.queriesOf(resource.id, resource.operations);
    const required = requiredIn(resource, reader, rules);
    if (required.length > 0) resource.requiredFields = required;
    if (resource.kind === 'records') resource.recordAddress = recordAddressOf(resource, address);
    if (resource.operations.list) resource.recordAt = placeOfRecord(resource, record, reader, rules);
  }
  connect(places, finder.places);
  const order = new Map(operations.map((operation, index) => [operation, index]));
  const placeOf = ({ operations: { list, read } }: Resource) => order.get((list ?? read)!)!;
  const resources = rules.bringFirst(places.map(({ resource }) => resource).sort((a, b) => placeOf(a) - placeOf(b)));
  return {
    unusedRules: rules.finish(),
    resources,
    groups,
    unassigned: operations.flatMap((operation) => {
      const refusal = leftOut.get(operation) ?? refused.get(operation);
      return refusal ? [{ operation, ...refusal }] : [];
    }),
  };
}

function requiredIn({ id, operations: { create } }: Resource, reader: SchemaReader, rules: AdapterRules): string[][] {
  const taken = create?.requestBody?.schema;
  return rules.choosePlaces(rules.settingsOf(id).fields.required, rules.defaults.fields.required, (place) => taken !== undefined && schemaAt(reader, taken, place) !== undefined);
}

function connect(all: Place[], places: Map<string, Place>): void {
  const missing = new Map<Resource, Set<number>>();
  const byLength = [...all].sort((a, b) => a.address.segments.length - b.address.segments.length);
  for (const { resource, address } of byLength) {
    const found = findParent(address, places);
    const own = found ? new Set(missing.get(found.parent)) : new Set<number>();
    address.segments.forEach((segment, index) => {
      if (parametersIn(segment).length > 0 && index >= (found?.length ?? 0)) own.add(index);
    });
    if (found) {
      resource.parent = found.parent;
      found.parent.children.push(resource);
      const recordIndex = found.length - 1;
      if (found.byRecord && !found.parent.operations.list) own.add(recordIndex);
    }
    missing.set(resource, own);
    resource.missingParameters = [...own].sort((a, b) => a - b).flatMap((index) => parametersIn(address.segments[index]));
  }
}

function findParent(address: Address, places: Map<string, Place>): { parent: Resource; length: number; byRecord: boolean } | undefined {
  for (let index = address.segments.length - 1; index > 0; index--) {
    if (address.parameters[index] === null) continue;
    const length = index + 1;
    const own = length < address.segments.length ? places.get(collectionKeyOf(address, length)) : undefined;
    if (own && own.resource.kind !== 'content') return { parent: own.resource, length, byRecord: false };
    const collection = places.get(collectionKeyOf(address, index));
    if (collection?.resource.kind === 'records') return { parent: collection.resource, length, byRecord: true };
    if (own) return { parent: own.resource, length, byRecord: false };
  }
  return undefined;
}

function recordAddressOf({ id, operations: { read } }: Resource, address: Address): string | null {
  if (!read) return null;
  const own = parseAddress(read.path);
  if (endsInParameter(own) && baseKeyOf(own) === address.key) return read.path;
  return `${id.replace(/\/$/, '')}/{${recordParametersOf(id, read.path)[0]}}`;
}

function placeOfRecord(resource: Resource, record: Place['record'], reader: SchemaReader, rules: AdapterRules): string[] | null {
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

class OperationAssigner {
  private readonly methods: Map<string, string[]>;

  constructor(
    private readonly located: Located[],
    private readonly finder: PlaceFinder,
    private readonly reader: SchemaReader,
    private readonly rules: AdapterRules,
  ) {
    this.methods = new Map([...Map.groupBy(located, ({ address }) => address.key)].map(([key, group]) => [key, group.map(({ operation }) => operation.method)]));
  }

  assign(): { refused: Map<ApiOperation, Refusal>; unclaimed: Located[] } {
    const refused = new Map<ApiOperation, Refusal>();
    const unclaimed = new Set<Located>();
    const isPost = ({ operation }: Located) => Number(operation.method === 'POST');
    for (const place of [...this.located].sort((a, b) => isPost(a) - isPost(b))) {
      const outcome = this.assignOne(place);
      if (outcome === null || (this.rules.isShortcut(place.operation) && !this.rules.hides(place.operation, place.address))) continue;
      if (outcome === UNCLAIMED) unclaimed.add(place);
      else refused.set(place.operation, outcome);
    }
    return { refused, unclaimed: this.located.filter((place) => unclaimed.has(place)) };
  }

  private assignOne({ operation, address }: Located): Outcome {
    const { method } = operation;
    const hidden = this.rules.hides(operation, address);
    if (hidden) return hidden;
    if (this.rules.isNamed(operation)) return null;
    if (!CONVENTIONAL_METHODS.includes(method)) {
      return { reason: 'method-outside-conventions', message: `${method} is not one of the methods that act on a resource.` };
    }
    const { places, refusals } = this.finder;
    const found = places.get(address.key)?.resource;
    if (found?.operations.read === operation && found.kind === 'content') return null;
    const own = found?.kind === 'content' ? undefined : found;
    if (method === 'QUERY') return UNCLAIMED;
    if (own?.kind === 'object') return this.assignToObject(own, operation, address);
    if (this.rules.isShortcut(operation)) return UNCLAIMED;
    if (own) return this.assignToCollection(own, operation, address);
    const collection = endsInParameter(address) ? places.get(baseKeyOf(address)) : undefined;
    if (collection?.resource.kind === 'records' && !collection.recordsAreListed) return this.assignToRecord(collection.resource, operation);
    return method === 'GET' ? refusals.get(address.key)! : UNCLAIMED;
  }

  private assignToObject(resource: Resource, operation: ApiOperation, address: Address): Outcome {
    if (operation.method !== 'POST') return this.take(resource, ROLES[operation.method], operation);
    const { postToRecord } = this.rules.defaults;
    const role = postToRecord?.value ?? this.roleOfPost(resource, operation, address);
    if (!role) return UNCLAIMED;
    if (postToRecord) this.rules.fits(postToRecord);
    return this.take(resource, role, operation);
  }

  private roleOfPost(resource: Resource, post: ApiOperation, address: Address): OperationRole | undefined {
    const methods = this.methods.get(address.key)!;
    if (methods.includes('PUT') || methods.includes('PATCH')) return this.finder.hasRecords(address.key) ? undefined : 'create';
    const sent = Object.keys(post.requestBody ? this.reader.readRecord(post.requestBody.schema).properties ?? {} : {});
    const known = [...resource.fields.map(({ name }) => name), ...resource.hiddenFields];
    const shared = sent.filter((name) => known.includes(name));
    if (sent.length > 0 && shared.length * 2 >= sent.length) return 'update';
    return methods.includes('DELETE') ? 'create' : undefined;
  }

  private assignToCollection(resource: Resource, operation: ApiOperation, address: Address): Outcome {
    const { method } = operation;
    if (resource.operations.list === operation) return null;
    if (method === 'POST') return this.take(resource, 'create', operation);
    if (method === 'GET') return this.finder.refusals.get(address.key) ?? this.take(resource, 'list', operation);
    return UNCLAIMED;
  }

  private assignToRecord(resource: Resource, operation: ApiOperation): Outcome {
    const canBeOpened = this.finder.readsRecord(parseAddress(operation.path).key);
    if (operation.method !== 'GET' && !canBeOpened && (!resource.identifier.recognized || isBareAddition(operation))) return UNCLAIMED;
    if (operation.method !== 'POST') return this.take(resource, ROLES[operation.method], operation);
    const { postToRecord } = this.rules.defaults;
    if (!postToRecord) return UNCLAIMED;
    const refusal = this.take(resource, postToRecord.value, operation);
    if (!refusal) this.rules.fits(postToRecord);
    return refusal;
  }

  private take(resource: Resource, role: OperationRole, operation: ApiOperation): Refusal | null {
    const { operations, id, name } = resource;
    if (operations[role] === operation) return null;
    if (this.rules.settingsOf(id).operations[role]?.value === null) {
      return { reason: 'left-out', message: `The adapter says that ${name} has no ${role} operation.` };
    }
    if (operations[role]) {
      return { reason: 'address-already-taken', message: `${operations[role].path} already has the ${role} operation of this resource.` };
    }
    operations[role] = operation;
    return null;
  }
}
