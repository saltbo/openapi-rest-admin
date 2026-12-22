import type { FieldPlace } from '../../../../adapter.d.ts';
import type { AdapterRules, Declaration } from './AdapterRules';
import { type Address, baseKeyOf, collectionKeyOf, endsInParameter, parseAddress, recordParametersOf } from './addresses';
import { type Description, describeResource, namesOf, type Place, quoted, schemaAt, sourceAt } from './describeResource';
import { identifyRecords } from './identifier';
import { findList, findObject, isListOf, isObject } from './listShape';
import { readPagination } from './pagination';
import type { SchemaReader } from './SchemaReader';
import { nameOfPlace, titleOfObject } from './titles';
import { titleOf } from '~/shared/lib/names';
import type { ApiOperation, ApiParameter, SchemaSource, UnassignedReason } from './types';

export interface Located {
  operation: ApiOperation;
  address: Address;
}

export interface Refusal {
  reason: UnassignedReason;
  message: string;
}

interface Opened {
  id: string;
  read: ApiOperation;
  address: Address;
  declaration?: Declaration;
}

const NOT_DESCRIBED: Refusal = { reason: 'response-not-described', message: 'The document does not describe a JSON response.' };

export class PlaceFinder {
  readonly places = new Map<string, Place>();
  readonly refusals = new Map<string, Refusal>();
  private readonly reads = new Map<string, ApiOperation>();
  private readonly addressed = new Set<string>();
  private readonly parameters: Map<string, ApiParameter>;

  constructor(
    private readonly located: Located[],
    private readonly reader: SchemaReader,
    private readonly rules: AdapterRules,
  ) {
    this.parameters = findRecordParameters(located);
    for (const { operation, address } of located) {
      if (endsInParameter(address)) this.addressed.add(baseKeyOf(address));
      if (operation.method === 'GET' && !this.reads.has(address.key)) this.reads.set(address.key, operation);
    }
  }

  find(): void {
    for (const declaration of this.rules.declarations) this.placeDeclared(declaration);
    const free = this.located.filter(({ operation, address }) => this.reads.get(address.key) === operation && !this.places.has(address.key) && !this.rules.isNamed(operation) && !this.rules.isShortcut(operation) && !this.rules.hides(operation, address));
    const [atValue, atWord] = [free.filter(({ address }) => endsInParameter(address)), free.filter(({ address }) => !endsInParameter(address))];
    for (const place of atWord) this.keep(place.address, this.readList({ id: place.operation.path, read: place.operation, address: place.address }));
    for (const place of atWord) if (!this.places.has(place.address.key)) this.placeObject(place);
    for (const place of atValue) this.placeAddressed(place);
  }

  hasRecords(key: string): boolean {
    return this.addressed.has(key);
  }

  private keep({ key }: Address, found: Place | Refusal): void {
    if ('reason' in found) this.refusals.set(key, found);
    else {
      this.places.set(key, found);
      this.refusals.delete(key);
    }
  }

  private placeDeclared(declaration: Declaration): void {
    const { id, at, address, list, named, settings } = declaration;
    const listed = list && this.readList({ id, read: list, address, declaration });
    if (listed && !('reason' in listed)) return void this.places.set(address.key, listed);
    const isOnlyList = settings.operations.list?.value !== null && (named.list !== undefined || settings.listAt !== undefined);
    const opened = isOnlyList ? undefined : this.openDeclared(declaration);
    if (opened) {
      this.places.set(address.key, opened);
      if (listed) this.refusals.set(address.key, listed);
    }
    else this.rules.report(at, listed?.message ?? `Nothing in the document reads "${id}". Name the operation that lists these records, or the one that reads one, in "operations".`);
  }

  private openDeclared(declaration: Declaration): Place | undefined {
    const { id, address, named, settings } = declaration;
    if (settings.operations.read?.value === null) return undefined;
    const ofRecord = named.read ? (recordParametersOf(id, named.read.path).length > 0 ? named.read : undefined) : this.reads.get(`${address.key}/{}`);
    const own = named.read ?? this.reads.get(address.key);
    const read = ofRecord ?? own;
    if (!read?.response || !isObject(this.reader, read.response.schema)) return undefined;
    return ofRecord ? this.describeRecords({ id, read, address, declaration }) : this.describeObject({ id, read, address, declaration });
  }

  private placeObject({ operation: read, address }: Located): void {
    const refusal = this.refusals.get(address.key)!;
    if (!read.response || refusal === NOT_DESCRIBED || !isObject(this.reader, read.response.schema)) return;
    if (refusal.reason !== 'plain-value' && this.isUnclearList(read, address)) return;
    this.keep(address, this.describeObject({ id: read.path, read, address }));
  }

  private isUnclearList(read: ApiOperation, address: Address): boolean {
    const name = nameOfPlace(address) ?? '';
    const shape = findList(this.reader, read.response!.schema, name, false);
    const isPlainList = shape.found && titleOf(shape.at.at(-1) ?? '') !== titleOf(name);
    return isPlainList || this.reads.has(`${address.key}/{}`) || readPagination(this.reader, read).style !== 'none';
  }

  private placeAddressed({ operation: read, address }: Located): void {
    const base = parseAddress(read.path.replace(/\/$/, '').replace(/\/[^/]*$/, ''));
    const collection = this.places.get(base.key);
    const isRecord = collection?.resource.kind === 'records' && !collection.recordsAreListed;
    if (isRecord) return;
    const list = this.readList({ id: read.path, read, address });
    if (!('reason' in list) && (collection?.recordsAreListed || this.isListItself(read, address))) return this.keep(address, list);
    if (!read.response || !isObject(this.reader, read.response.schema)) {
      return this.keep(address, 'reason' in list ? list : { reason: 'plain-value', message: 'The response is one value, not a list or an object.' });
    }
    const holdsRecords = !collection && base.segments.length > 0 && !endsInParameter(base);
    if (!holdsRecords) return this.keep(address, this.describeObject({ id: read.path, read, address }));
    const id = this.located.find((other) => other.address.key === base.key)?.operation.path ?? read.path.slice(0, read.path.replace(/\/$/, '').lastIndexOf('/'));
    this.places.set(base.key, this.describeRecords({ id, read, address: base }));
  }

  private isListItself(read: ApiOperation, address: Address): boolean {
    const response = this.reader.readRecord(read.response!.schema);
    if (response.type === 'array') return true;
    const name = nameOfPlace(address) ?? '';
    return !identifyRecords(this.reader, response, name, pathParameterOf(read, address.parameters.at(-1)!)).recognized;
  }

  private readList({ id, read: list, address, declaration }: Opened): Place | Refusal {
    const { reader, rules } = this;
    const name = nameOfPlace(address) || id;
    const response = list.response && reader.readRecord(list.response.schema);
    if (!response || Object.keys(response).length === 0) return NOT_DESCRIBED;
    const source = list.response!.schema;
    const parameter = this.recordParameterOf(address, declaration);
    const isKnownAsList = this.addressed.has(address.key) || (declaration !== undefined && parameter !== undefined) || readPagination(reader, list).style !== 'none';
    const declared = rules.choose(rules.settingsOf(id).listAt, rules.defaults.listAt, (place) => listAtPlace(reader, source, place));
    const shape = declared ?? findList(reader, source, name, isKnownAsList);
    if (!shape.found) return shape;
    const record = reader.readRecord(shape.record);
    if (Object.keys(record.properties ?? {}).length === 0) {
      return { reason: 'records-without-fields', message: `The document names no fields for the records of ${name}.` };
    }
    const read = this.reads.get(`${address.key}/{}`)?.response;
    const recordsAreListed = read !== undefined && !declaration?.named.read && isListOf(reader, read.schema, record, name);
    return this.describe({
      ...{ id, name, address, declaration, recordsAreListed },
      kind: 'records',
      title: titleOf(name),
      source: shape.record,
      operations: { list },
      listAt: shape.at,
      parameter: recordsAreListed ? undefined : parameter,
    });
  }

  private describeRecords({ id, read, address, declaration }: Opened): Place {
    const name = nameOfPlace(address) || id;
    const parameter = this.recordParameterOf(address, declaration);
    const root = identifyRecords(this.reader, this.reader.readRecord(read.response!.schema), name, parameter);
    const recordAt = this.placeOfObject(id, read, name, root.recognized ? root.at[0] : undefined);
    const source = sourceAt(this.reader, read.response!.schema, recordAt)!;
    return this.describe({ id, name, address, declaration, source, recordAt, parameter, kind: 'records', title: titleOf(name), operations: { read } });
  }

  private describeObject({ id, read, address, declaration }: Opened): Place {
    const name = nameOfPlace(address) || id;
    const recordAt = this.placeOfObject(id, read, name);
    const source = sourceAt(this.reader, read.response!.schema, recordAt)!;
    return this.describe({ id, name, address, declaration, source, recordAt, kind: 'object', title: titleOfObject(address, read), operations: { read } });
  }

  private describe(description: Description): Place {
    return describeResource(description, this.reader, this.rules);
  }

  private placeOfObject(id: string, read: ApiOperation, name: string, identifier?: string): string[] {
    const source = read.response!.schema;
    const { key } = parseAddress(read.path);
    const written = this.located.filter(({ address }) => address.key === key).flatMap(({ operation }) => Object.keys(operation.requestBody?.form.properties ?? {}));
    const declared = this.rules.choose(this.rules.settingsOf(id).recordAt, this.rules.defaults.recordAt, (place) => {
      const at = namesOf(place);
      return schemaAt(this.reader, source, at) ? at : `The response has nothing at ${quoted(at)}.`;
    });
    return declared ?? findObject(this.reader, source, name, written, identifier);
  }

  private recordParameterOf(address: Address, declaration?: Declaration): ApiParameter | undefined {
    const of = (operation?: ApiOperation) => {
      const [name] = operation ? recordParametersOf(declaration!.id, operation.path) : [];
      return name === undefined ? undefined : pathParameterOf(operation!, name);
    };
    const { read, replace, update, delete: remove } = declaration?.named ?? {};
    return of(read) ?? this.parameters.get(address.key) ?? of(replace) ?? of(update) ?? of(remove);
  }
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

function pathParameterOf(operation: ApiOperation, name: string): ApiParameter {
  const declared = operation.parameters.find((parameter) => parameter.in === 'path' && parameter.name === name);
  return declared ?? { name, in: 'path', required: true, schema: {} };
}

function listAtPlace(reader: SchemaReader, source: SchemaSource, place: FieldPlace) {
  const at = namesOf(place);
  const list = schemaAt(reader, source, at);
  if (list?.type !== 'array') return `The response has no list at ${quoted(at)}.`;
  return { found: true as const, at, record: list.items };
}
