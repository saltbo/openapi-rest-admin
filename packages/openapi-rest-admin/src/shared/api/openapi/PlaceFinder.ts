import type { FieldPlace } from '../../../../adapter.d.ts';
import { type AdapterRules, type Declaration, namesOf } from './AdapterRules';
import { type Address, baseKeyOf, collectionKeyOf, endsInParameter, nounOf, parseAddress, recordParametersOf, wordsOf } from './addresses';
import { type Description, describeResource, type Place, quoted, schemaAt, sourceAt } from './describeResource';
import { identifyRecords } from './identifier';
import { contentFormOf } from './contentForm';
import { findList, findObject, isListOf, isObject, isPlainValue } from './listShape';
import { readPagination } from './pagination';
import type { SchemaReader } from './SchemaReader';
import { nameOfPlace, saysNothing, spellingsOf, titleOfContent, titleOfList, titleOfObject } from './titles';
import { titleOf } from '~/shared/lib/names';
import type { ApiOperation, ApiParameter, Refusal, SchemaSource, UnassignedReason } from './types';

export interface Located {
  operation: ApiOperation;
  address: Address;
}

interface NoList {
  reason: UnassignedReason | 'not-a-list';
  message: string;
}

interface Opened {
  id: string;
  read: ApiOperation;
  address: Address;
  declaration?: Declaration;
}

const NOT_DESCRIBED: NoList = { reason: 'not-a-list', message: 'The document does not describe a JSON response.' };
const ENDLESS: Refusal = { reason: 'endless-answer', message: 'The answer is a stream of events that does not end.' };
const TAKEN: Refusal = { reason: 'address-already-taken', message: 'The records at this address are opened by their identifier, and this operation gives something else.' };
const NOT_A_RECORD = ['text', 'file', 'yes-or-no'];

export class PlaceFinder {
  readonly places = new Map<string, Place>();
  readonly refusals = new Map<string, Refusal>();
  private readonly noLists = new Map<string, NoList>();
  private readonly reads = new Map<string, ApiOperation>();
  private readonly addressed = new Set<string>();
  private readonly parameters: Map<string, ApiParameter>;
  private readonly words: Set<string>;
  private readonly isWord = (word: string) => this.words.has(word);
  private readonly spelled: Map<string, string>;

  constructor(
    private readonly located: Located[],
    private readonly reader: SchemaReader,
    private readonly rules: AdapterRules,
  ) {
    this.parameters = findRecordParameters(located);
    this.words = new Set(located.flatMap(({ operation: { summary = '', tags } }) => [summary, ...tags].flatMap(wordsOf)));
    this.spelled = spellingsOf(reader.names);
    for (const { operation, address } of located) {
      if (endsInParameter(address)) this.addressed.add(baseKeyOf(address));
      if (operation.method === 'GET' && !this.reads.has(address.key)) this.reads.set(address.key, operation);
    }
  }

  find(): void {
    for (const declaration of this.rules.declarations) if (declaration.saysHowToRead) this.placeDeclared(declaration);
    this.placeFree();
    const unread = this.rules.declarations.filter(({ address }) => !this.places.has(address.key));
    if (unread.length === 0) return;
    for (const declaration of unread) {
      const { at, id, saysHowToRead, isIncomplete } = declaration;
      if (!saysHowToRead && !isIncomplete) this.rules.skip(at, nothingReads(id));
      this.rules.release(declaration);
    }
    this.placeFree();
    for (const declaration of unread) if (this.places.has(declaration.address.key)) this.rules.restore(declaration);
  }

  private placeFree(): void {
    const free = this.located.filter(({ operation, address }) => this.reads.get(address.key) === operation && !this.places.has(address.key) && !this.rules.isNamed(operation) && !this.rules.isShortcut(operation) && !this.rules.hides(operation, address));
    const [atValue, atWord] = [free.filter(({ address }) => endsInParameter(address)), free.filter(({ address }) => !endsInParameter(address))];
    for (const place of atWord) this.keep(place.address, this.readList({ id: place.operation.path, read: place.operation, address: place.address }));
    for (const place of atWord) if (!this.places.has(place.address.key)) this.placeObject(place);
    for (const place of atValue) this.placeAddressed(place);
    for (const place of free) this.placeContent(place);
  }

  readsRecord(key: string): boolean {
    return this.reads.has(key) && this.places.get(key)?.resource.kind !== 'content';
  }

  hasRecords(key: string): boolean {
    return this.addressed.has(key);
  }

  private keep({ key }: Address, found: Place | NoList): void {
    if ('reason' in found) this.noLists.set(key, found);
    else {
      this.places.set(key, found);
      this.noLists.delete(key);
    }
  }

  private placeContent({ operation: read, address }: Located): void {
    const refusal = this.noLists.get(address.key);
    if (!refusal) return;
    const form = contentFormOf(read, this.reader);
    if (this.places.has(address.key)) this.refusals.set(address.key, TAKEN);
    else if (form === 'endless') this.refusals.set(address.key, ENDLESS);
    else if (refusal.reason !== 'not-a-list') this.refusals.set(address.key, refusal as Refusal);
    else this.places.set(address.key, this.describe({ id: read.path, name: nameOfPlace(address) || read.path, address, source: {}, kind: 'content', content: form, title: titleOfContent(address, read), operations: { read } }));
  }

  private placeDeclared(declaration: Declaration): void {
    const { id, at, address, list, named, settings, isIncomplete } = declaration;
    const listed = list && this.readList({ id, read: list, address, declaration });
    if (listed && !('reason' in listed)) return void this.places.set(address.key, listed);
    const isOnlyList = settings.operations.list?.value !== null && (named.list !== undefined || settings.listAt !== undefined);
    const opened = isOnlyList ? undefined : this.openDeclared(declaration);
    if (opened) {
      this.places.set(address.key, opened);
      if (listed) this.refusals.set(address.key, { reason: 'list-unclear', message: listed.message });
    }
    else if (!isIncomplete) this.rules.skip(at, listed?.message ?? nothingReads(id));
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
    const refusal = this.noLists.get(address.key)!;
    if (!read.response || refusal === NOT_DESCRIBED || !isObject(this.reader, read.response.schema)) return;
    if (refusal.reason !== 'not-a-list' && this.isUnclearList(read, address)) return;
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
    if (isRecord) {
      if (NOT_A_RECORD.includes(contentFormOf(read, this.reader))) this.keep(address, NOT_DESCRIBED);
      return;
    }
    const list = this.readList({ id: read.path, read, address });
    if (!('reason' in list) && (collection?.recordsAreListed || this.isListItself(read, address))) return this.keep(address, list);
    if (!read.response || !isObject(this.reader, read.response.schema)) {
      return this.keep(address, 'reason' in list ? list : NOT_DESCRIBED);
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

  private readList({ id, read: list, address, declaration }: Opened): Place | NoList {
    const { reader, rules } = this;
    const name = nameOfPlace(address) || id;
    const response = list.response && reader.readRecord(list.response.schema);
    if (!response || Object.keys(response).length === 0) return NOT_DESCRIBED;
    const answer = list.response!.schema;
    const parameter = this.recordParameterOf(address, declaration);
    const isKnownAsList = this.addressed.has(address.key) || (declaration !== undefined && parameter !== undefined) || readPagination(reader, list).style !== 'none';
    const own = rules.settingsOf(id).listAt;
    const declared = own && response.type === 'array' ? { found: true as const, at: namesOf(own.value), record: response.items as SchemaSource } : rules.choose(own, rules.defaults.listAt, (place) => listAtPlace(reader, answer, place));
    const shape = declared ?? findList(reader, answer, name, isKnownAsList);
    if (!shape.found) return shape;
    const isSetting = declared === undefined && shape.at.length > 0 && isPlainValue(reader.readRecord(shape.record)) && this.changesFields(address, shape.at.at(-1)!);
    if (isSetting) return { reason: 'not-a-list', message: 'The response is an object that another operation changes.' };
    const valueField = isPlainValue(reader.readRecord(shape.record)) ? (parameter?.name ?? (saysNothing(name) ? 'value' : nounOf(name).join('_'))) : undefined;
    const source = valueField === undefined ? shape.record : { type: 'object' as const, properties: { [valueField]: shape.record }, required: [valueField] };
    const record = reader.readRecord(source);
    const read = this.reads.get(`${address.key}/{}`)?.response;
    const recordsAreListed = read !== undefined && !declaration?.named.read && isListOf(reader, read.schema, record, name);
    return this.describe({
      ...{ id, name, address, declaration, recordsAreListed },
      kind: 'records',
      title: titleOfList(name, address, list, { parameter, isWord: this.isWord, spelled: this.spelled }),
      source,
      valueField,
      operations: { list },
      listAt: shape.at,
      parameter: recordsAreListed ? undefined : parameter,
    });
  }

  private changesFields({ key }: Address, field: string): boolean {
    return this.located.some(({ operation: { method, requestBody }, address }) => address.key === key && method === 'POST' && requestBody?.form.properties?.[field] !== undefined);
  }

  private describeRecords({ id, read, address, declaration }: Opened): Place {
    const name = nameOfPlace(address) || id;
    const parameter = this.recordParameterOf(address, declaration);
    const root = identifyRecords(this.reader, this.reader.readRecord(read.response!.schema), name, parameter);
    const recordAt = this.placeOfObject(id, read, name, root.recognized ? root.at[0] : undefined);
    const source = sourceAt(this.reader, read.response!.schema, recordAt)!;
    return this.describe({ id, name, address, declaration, source, recordAt, parameter, kind: 'records', title: titleOfList(name, address, read, { parameter, isWord: this.isWord, spelled: this.spelled }), operations: { read } });
  }

  private describeObject({ id, read, address, declaration }: Opened): Place {
    const name = nameOfPlace(address) || id;
    const recordAt = this.placeOfObject(id, read, name);
    const source = sourceAt(this.reader, read.response!.schema, recordAt)!;
    return this.describe({ id, name, address, declaration, source, recordAt, kind: 'object', title: titleOfObject(address, read), operations: { read } });
  }

  private describe(description: Description): Place {
    const declaration = description.declaration ?? this.rules.declarations.find(({ address }) => address.key === description.address.key);
    return describeResource({ ...description, declaration, id: declaration?.id ?? description.id }, this.reader, this.rules);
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

const nothingReads = (id: string) => `Nothing in the document reads "${id}". Name the operation that lists these records, or the one that reads one, in "operations".`;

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
