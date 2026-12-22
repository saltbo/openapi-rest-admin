import { titleOf } from '~/shared/lib/names';
import type { Adaptation } from './adapter';
import { AdapterRules } from './AdapterRules';
import { type Address, baseKeyOf, collectionKeyOf, endsInParameter, parametersIn, parseAddress, recordParametersOf } from './addresses';
import { namesOf, type Place, quoted, schemaAt } from './describeResource';
import { findRecord } from './listShape';
import { type Located, PlaceFinder, type Refusal } from './PlaceFinder';
import type { SchemaReader } from './SchemaReader';
import type { ApiOperation, OperationRole, Resource, ResourceMap } from './types';

const CONVENTIONAL_METHODS = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const ROLES: Record<string, OperationRole> = { GET: 'read', PUT: 'replace', PATCH: 'update', DELETE: 'delete' };
const LEFT_OUT: Refusal = { reason: 'left-out', message: 'The adapter leaves out this address.' };
const STANDS_ALONE: Refusal = { reason: 'stands-alone', message: 'The operation belongs to no list, record, or object that the admin shows.' };
const NEVER_READ: Refusal = { reason: 'never-read', message: 'The document has no operation that reads what stands at this address.' };
const POSTS_TO_RECORD: Refusal = { reason: 'posts-to-a-record', message: 'POST can change what stands here or start an action, and the document does not say which.' };

export function inferResources(operations: ApiOperation[], reader: SchemaReader, adaptation: Adaptation): ResourceMap {
  const rules = new AdapterRules(adaptation, operations);
  const kept = new Set(operations.filter((operation) => !rules.leavesOut(operation)));
  const located = [...kept].map((operation) => ({ operation, address: parseAddress(operation.path) }));
  const finder = new PlaceFinder(located, reader, rules);
  finder.find();
  const refused = new OperationAssigner(located, finder, reader, rules).assign();
  const places = [...finder.places.values()];
  for (const { resource, address, record } of places) {
    resource.tags = [...new Set(Object.values(resource.operations).flatMap((operation) => operation.tags))];
    resource.query = rules.queriesOf(resource.id, resource.operations);
    if (resource.kind === 'records') resource.recordAddress = recordAddressOf(resource, address);
    if (resource.operations.list) resource.recordAt = placeOfRecord(resource, record, reader, rules);
  }
  connect(places, finder.places);
  rules.finish();
  const order = new Map(operations.map((operation, index) => [operation, index]));
  const placeOf = ({ operations: { list, read } }: Resource) => order.get((list ?? read)!)!;
  return {
    resources: places.map(({ resource }) => resource).sort((a, b) => placeOf(a) - placeOf(b)),
    unassigned: operations.flatMap((operation) => {
      const refusal = kept.has(operation) ? refused.get(operation) : LEFT_OUT;
      return refusal ? [{ operation, ...refusal }] : [];
    }),
  };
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
    if (own) return { parent: own.resource, length, byRecord: false };
    const collection = places.get(collectionKeyOf(address, index));
    if (collection?.resource.kind === 'records') return { parent: collection.resource, length, byRecord: true };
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

  assign(): Map<ApiOperation, Refusal> {
    const refused = new Map<ApiOperation, Refusal>();
    const isPost = ({ operation }: Located) => Number(operation.method === 'POST');
    for (const place of [...this.located].sort((a, b) => isPost(a) - isPost(b))) {
      const refusal = this.assignOne(place);
      if (refusal && !(this.rules.isShortcut(place.operation) && refusal.reason !== 'hidden')) refused.set(place.operation, refusal);
    }
    return refused;
  }

  private assignOne({ operation, address }: Located): Refusal | null {
    const { method } = operation;
    if (this.rules.hides(operation, address)) return { reason: 'hidden', message: 'The adapter hides this resource.' };
    if (this.rules.isNamed(operation)) return null;
    if (!CONVENTIONAL_METHODS.includes(method)) {
      return { reason: 'method-outside-conventions', message: `${method} is not one of the methods that act on a resource.` };
    }
    const own = this.finder.places.get(address.key)?.resource;
    if (own?.kind === 'object') return this.assignToObject(own, operation, address);
    if (this.rules.isShortcut(operation)) return STANDS_ALONE;
    if (own) return this.assignToCollection(own, operation, address);
    const collection = endsInParameter(address) ? this.finder.places.get(baseKeyOf(address)) : undefined;
    if (collection?.resource.kind === 'records' && !collection.recordsAreListed) return this.assignToRecord(collection.resource, operation);
    return this.assignOutside(operation, address);
  }

  private assignToObject(resource: Resource, operation: ApiOperation, address: Address): Refusal | null {
    if (operation.method !== 'POST') return this.take(resource, ROLES[operation.method], operation);
    const { postToRecord } = this.rules.defaults;
    const role = postToRecord?.value ?? this.roleOfPost(resource, operation, address);
    if (!role) return POSTS_TO_RECORD;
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

  private assignToCollection(resource: Resource, operation: ApiOperation, address: Address): Refusal | null {
    const { method } = operation;
    if (resource.operations.list === operation) return null;
    if (method === 'POST') return this.take(resource, 'create', operation);
    if (method === 'GET') return this.finder.refusals.get(address.key) ?? this.take(resource, 'list', operation);
    return { reason: 'acts-on-whole-collection', message: `${method} acts on all of ${resource.name} at once, not on one record.` };
  }

  private assignToRecord(resource: Resource, operation: ApiOperation): Refusal | null {
    if (operation.method !== 'POST') return this.take(resource, ROLES[operation.method], operation);
    const { postToRecord } = this.rules.defaults;
    if (!postToRecord) return POSTS_TO_RECORD;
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

  private assignOutside(operation: ApiOperation, address: Address): Refusal | null {
    const { places, refusals } = this.finder;
    const key = endsInParameter(address) ? baseKeyOf(address) : address.key;
    const refusal = refusals.get(address.key);
    if (refusal && operation.method === 'GET') return refusal;
    const unrecognized = refusal ?? (places.has(key) ? undefined : refusals.get(key));
    if (unrecognized) return { reason: 'list-not-recognized', message: `What stands at this address is not recognized. ${unrecognized.message}` };
    const isAlone = operation.method === 'POST' && this.methods.get(address.key)!.length === 1;
    if (!isAlone || this.finder.hasRecords(address.key)) return NEVER_READ;
    return this.assignAction(operation, address);
  }

  private assignAction(operation: ApiOperation, address: Address): Refusal | null {
    const recordIndex = address.segments.length - 2;
    const isUnderRecord = !endsInParameter(address) && Boolean(address.parameters[recordIndex]);
    const collection = isUnderRecord ? this.finder.places.get(collectionKeyOf(address, recordIndex)) : undefined;
    if (collection?.resource.kind !== 'records' || collection.recordsAreListed) return STANDS_ALONE;
    const { resource } = collection;
    const name = address.segments.at(-1)!;
    const rule = this.rules.settingsOf(resource.id).actions[name];
    if (rule) this.rules.fits(rule);
    if (rule?.value === null || rule?.value.operation !== undefined) {
      return { reason: 'left-out', message: `The adapter says that ${resource.name} has no such action.` };
    }
    const query = this.rules.queryOf(operation, rule?.value.query, `${rule?.at}/query`);
    resource.actions.push({ name, title: rule?.value.title ?? titleOf(name), operation, query, onRecord: true });
    return null;
  }
}
