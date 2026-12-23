import type { ActionRule, FieldPlace, OperationRule, QueryValues } from '../../../../adapter.d.ts';
import { type Adaptation, AdapterError, type DefaultSettings, type Placed, type ResourceSettings } from './adapter';
import { type Address, baseKeyOf, endsInParameter, fitsPattern, parseAddress, recordParametersOf } from './addresses';
import { titleOfAction } from './titles';
import type { ApiOperation, DocumentProblem, OperationRole, Operations, Refusal, Resource, ResourceAction } from './types';

export interface Declaration {
  id: string;
  at: string;
  address: Address;
  settings: ResourceSettings;
  list?: ApiOperation;
  named: Operations;
  actions: ResourceAction[];
  saysHowToRead: boolean;
  isIncomplete: boolean;
}

export const namesOf = (place: FieldPlace): string[] => (typeof place === 'string' ? [place] : place);

const NOTHING: ResourceSettings = { fields: {}, operations: {}, actions: {} };
const READING = ['GET', 'HEAD', 'QUERY'];
export const REACHING_ALL = ['PUT', 'DELETE'];
const signatureOf = ({ method, path }: ApiOperation) => `${method} ${path}`;

export class AdapterRules {
  readonly defaults: DefaultSettings;
  readonly declarations: Declaration[] = [];
  private readonly mistakes: DocumentProblem[] = [];
  private readonly unused = new Map<string, DocumentProblem>();
  private readonly fitting = new Set<string>();
  private readonly conventional: { at: string; name: string }[] = [];
  private readonly owners = new Map<ApiOperation, string>();
  private readonly shortcuts = new Set<ApiOperation>();
  private readonly hidden = new Map<string, Refusal>();
  private readonly bySignature: Map<string, ApiOperation>;

  constructor(private readonly adaptation: Adaptation, private readonly operations: ApiOperation[]) {
    this.defaults = adaptation.defaults;
    this.bySignature = new Map(operations.map((operation) => [signatureOf(operation), operation]));
    const keys = new Map<string, string>();
    for (const [id, { value, at }] of adaptation.resources) {
      const address = parseAddress(id);
      const same = keys.get(address.key);
      if (same !== undefined) this.refuse(at, `This is the same address as ${same}.`);
      else this.declare(id, at, address, value);
      keys.set(address.key, id);
    }
  }

  leavesOut({ path }: ApiOperation): Refusal | undefined {
    const fitting = this.adaptation.leaveOut.filter(({ pattern }) => fitsPattern(pattern, path));
    for (const { at } of fitting) this.fitting.add(at);
    return fitting.length > 0 ? leftOut(fitting.at(-1)!.reason) : undefined;
  }

  headersOf({ path }: ApiOperation): Record<string, string> | undefined {
    const fitting = this.adaptation.headers.filter(({ pattern }) => fitsPattern(pattern, path));
    for (const { at } of fitting) this.fitting.add(at);
    return fitting.length > 0 ? Object.assign({}, ...fitting.map(({ values }) => values)) : undefined;
  }

  settingsOf(id: string): ResourceSettings {
    return this.adaptation.resources.get(id)?.value ?? NOTHING;
  }

  bringFirst(resources: Resource[]): Resource[] {
    const leading = this.adaptation.first.flatMap(({ id, at }) => {
      const resource = resources.find((candidate) => candidate.id === id);
      if (!resource) this.skip(at, `The admin has no resource at "${id}".`);
      else if (resource.parent) this.skip(at, `This resource is found inside "${resource.parent.id}", so it has no place of its own.`);
      else return [resource];
      return [];
    });
    for (const resource of leading) resource.comesFirst = true;
    return [...new Set([...leading, ...resources])];
  }

  isNamed(operation: ApiOperation): boolean {
    return this.owners.has(operation) && !this.shortcuts.has(operation);
  }

  isShortcut(operation: ApiOperation): boolean {
    return this.shortcuts.has(operation);
  }

  hides(operation: ApiOperation, address: Address): Refusal | undefined {
    const owner = this.owners.get(operation);
    if (owner !== undefined) return this.hidden.get(owner);
    return this.hidden.get(address.key) ?? (endsInParameter(address) ? this.hidden.get(baseKeyOf(address)) : undefined);
  }

  hiddenAt(key: string): Refusal | undefined {
    return this.hidden.get(key);
  }

  choose<T, R>(own: Placed<T> | undefined, shared: Placed<T> | undefined, fit: (value: T) => R | string): R | undefined {
    if (own) {
      const result = fit(own.value);
      if (typeof result !== 'string') return result;
      this.skip(own.at, result);
      return undefined;
    }
    if (!shared) return undefined;
    const result = fit(shared.value);
    if (typeof result === 'string') return undefined;
    this.fitting.add(shared.at);
    return result;
  }

  chooseNames(own: Placed<string[]> | undefined, shared: Placed<string[]> | undefined, known: string[]): string[] {
    return this.choosePlaces(own, shared, ([name]) => known.includes(name)).flat();
  }

  choosePlaces(own: Placed<FieldPlace[]> | undefined, shared: Placed<FieldPlace[]> | undefined, isKnown: (place: string[]) => boolean): string[][] {
    const placed = own ?? shared;
    return (placed?.value ?? []).flatMap((place, index) => {
      const at = `${placed!.at}/${index}`;
      const names = namesOf(place);
      if (isKnown(names)) this.fitting.add(at);
      else if (own) this.skip(at, `The record has no field "${names.join('.')}".`);
      return isKnown(names) ? [names] : [];
    });
  }

  queryOf(operation: ApiOperation, asked: QueryValues = {}, at = ''): QueryValues {
    const known = operation.parameters.filter((parameter) => parameter.in === 'query').map((parameter) => parameter.name);
    const own = Object.entries(asked).filter(([name]) => {
      if (!known.includes(name)) this.skip(`${at}/${name}`, `${signatureOf(operation)} has no query parameter "${name}".`);
      return known.includes(name);
    });
    const shared = Object.entries(this.defaults.query).filter(([name]) => known.includes(name));
    for (const [, { at: place }] of shared) this.fitting.add(place);
    return { ...Object.fromEntries(shared.map(([name, { value }]) => [name, value])), ...Object.fromEntries(own) };
  }

  queriesOf(id: string, operations: Operations): Partial<Record<OperationRole, QueryValues>> {
    const rules = this.settingsOf(id).operations;
    for (const role of Object.keys(rules) as OperationRole[]) {
      const { value } = rules[role]!;
      const namesNone = value !== null && typeof value === 'object' && value.operation === undefined;
      if (namesNone && !operations[role]) {
        this.skip(rules[role]!.at, `By the conventions this resource has no ${role} operation. Name one in "operation".`);
      }
    }
    return Object.fromEntries(
      (Object.keys(operations) as OperationRole[]).map((role) => {
        const rule = rules[role];
        const own = rule?.value && typeof rule.value === 'object' ? rule.value.query : undefined;
        return [role, this.queryOf(operations[role]!, own, `${rule?.at}/query`)];
      }),
    );
  }

  fits(shared: Placed<unknown>): void {
    this.fitting.add(shared.at);
  }

  skip(at: string, message: string): void {
    if (!this.unused.has(at)) this.unused.set(at, { at, message });
  }

  release({ address }: Declaration): void {
    for (const [operation, owner] of this.owners) {
      if (owner !== address.key) continue;
      this.owners.delete(operation);
      this.shortcuts.delete(operation);
    }
  }

  restore({ address, named, actions }: Declaration): void {
    for (const operation of [...Object.values(named), ...actions.map((action) => action.operation)]) this.owners.set(operation, address.key);
    for (const { operation } of actions) this.shortcuts.add(operation);
  }

  finish(): DocumentProblem[] {
    const { fields, query, ...single } = this.defaults;
    const shared: { at: string }[] = [
      ...Object.values(single).filter((placed) => placed !== undefined),
      ...Object.values(query),
      ...Object.values(fields).flatMap(({ value, at }) => (value as FieldPlace[]).map((_, index) => ({ at: `${at}/${index}` }))),
    ];
    for (const { at } of shared) {
      if (!this.fitting.has(at)) this.skip(at, 'No resource of this document fits this rule.');
    }
    for (const { at, pattern } of [...this.adaptation.leaveOut, ...this.adaptation.headers]) {
      if (!this.fitting.has(at)) this.skip(at, `The document has no address that fits "${pattern}".`);
    }
    for (const { at, name } of this.conventional) {
      const isFound = !this.unused.has(at.split('/actions/')[0]);
      if (isFound && !this.fitting.has(at)) this.skip(at, `By the conventions this resource has no action "${name}". Name one in "operation".`);
    }
    if (this.mistakes.length > 0) throw new AdapterError(this.mistakes);
    return [...this.unused.values()];
  }

  private refuse(at: string, message: string): void {
    this.mistakes.push({ at, message });
  }

  private declare(id: string, at: string, address: Address, settings: ResourceSettings): void {
    const named: Operations = {};
    for (const [role, { value, at: place }] of Object.entries(settings.operations) as [OperationRole, Placed<OperationRule | null>][]) {
      const signature = typeof value === 'string' ? value : value?.operation;
      if (signature === undefined) continue;
      const operation = this.claim(signature, typeof value === 'string' ? place : `${place}/operation`, id, address);
      if (!operation) continue;
      if (this.asksForRecord(id, operation, role, place)) named[role] = operation;
      else this.owners.delete(operation);
    }
    const actions = Object.entries(settings.actions).flatMap(([name, placed]) => this.readAction(id, address, name, placed));
    const hidden = settings.hidden?.value;
    if (hidden) return this.hide(id, at, address, hidden);

    const leavesOutList = settings.operations.list?.value === null;
    const list = leavesOutList ? undefined : (named.list ?? this.bySignature.get(`GET ${id}`));
    const isIncomplete = (['list', 'read'] as const).some((role) => this.namesOperation(settings, role) && !named[role]);
    this.declarations.push({ id, at, address, settings, list, named, actions, saysHowToRead: isAboutReading(settings), isIncomplete });
  }

  private namesOperation({ operations }: ResourceSettings, role: OperationRole): boolean {
    const value = operations[role]?.value;
    return typeof value === 'string' || value?.operation !== undefined;
  }

  private hide(id: string, at: string, address: Address, reason: string): void {
    this.hidden.set(address.key, leftOut(reason));
    if (!this.operations.some((operation) => this.hides(operation, parseAddress(operation.path)))) {
      this.skip(at, `The document has no operation at "${id}", so there is nothing to hide.`);
    }
  }

  private readAction(id: string, address: Address, name: string, { value, at }: Placed<ActionRule | null>): ResourceAction[] {
    if (!value?.operation) {
      this.conventional.push({ at, name });
      return [];
    }
    const operation = this.claim(value.operation, `${at}/operation`, id, address);
    if (!operation) return [];
    this.shortcuts.add(operation);
    const record = this.recordAskedBy(id, operation);
    const own = parseAddress(operation.path);
    const { title = titleOfAction(operation, own, undefined, name), query, reachesAll = own.key === address.key && REACHING_ALL.includes(operation.method) } = value;
    return [{
      name,
      title,
      operation,
      query: this.queryOf(operation, query, `${at}/query`),
      onRecord: record !== undefined,
      asks: recordParametersOf(id, operation.path).filter((parameter) => parameter !== record),
      ...(reachesAll && { reachesAll }),
    }];
  }

  private recordAskedBy(id: string, operation: ApiOperation): string | undefined {
    const asked = recordParametersOf(id, operation.path);
    if (asked.length < 2) return asked[0];
    const read = this.settingsOf(id).operations.read?.value;
    const signature = typeof read === 'string' ? read : read?.operation;
    const known = signature && recordParametersOf(id, signature.slice(signature.indexOf(' ') + 1))[0];
    return asked.find((parameter) => parameter === known);
  }

  private claim(signature: string, at: string, id: string, address: Address): ApiOperation | undefined {
    const operation = this.bySignature.get(signature);
    if (!operation) {
      this.skip(at, `The document has no operation "${signature}".${this.suggest(signature)}`);
      return undefined;
    }
    const owner = this.owners.get(operation);
    if (owner !== undefined && owner !== address.key) {
      this.refuse(at, `${signature} is already named for another resource, and an operation belongs to one resource.`);
      return undefined;
    }
    this.owners.set(operation, address.key);
    return operation;
  }

  private asksForRecord(id: string, operation: ApiOperation, role: OperationRole, at: string): boolean {
    const asked = recordParametersOf(id, operation.path);
    const allowed = role === 'list' || role === 'create' ? 0 : 1;
    if (asked.length > allowed) this.refuse(at, tooManyValues(operation, asked, id));
    else if ((role === 'list' || role === 'read') && !READING.includes(operation.method)) this.refuse(at, `${signatureOf(operation)} may change something, and the admin sends this request on its own. Name an operation that only reads.`);
    else if (role === 'read' && asked.length === 0 && this.lists(id, operation)) this.skip(at, `The address of ${signatureOf(operation)} does not say which record to read.`);
    else return true;
    return false;
  }

  private lists(id: string, read: ApiOperation): boolean {
    const rule = this.settingsOf(id).operations.list;
    if (rule) return rule.value !== null;
    const own = this.bySignature.get(`GET ${id}`);
    return own !== undefined && own !== read;
  }

  private suggest(signature: string): string {
    const path = signature.slice(signature.indexOf(' ') + 1);
    const { key } = parseAddress(path);
    const near = this.operations.filter((operation) => parseAddress(operation.path).key === key).map(signatureOf);
    return near.length > 0 ? ` At this address it has ${near.join(', ')}.` : '';
  }
}

const leftOut = (message: string): Refusal => ({ reason: 'left-out', message });

const isAboutReading = ({ operations, listAt, recordAt, identifier, pagination }: ResourceSettings) =>
  Object.keys(operations).length > 0 || [listAt, recordAt, identifier, pagination].some((rule) => rule !== undefined);

function tooManyValues(operation: ApiOperation, asked: string[], id: string): string {
  return `The address of ${signatureOf(operation)} asks for ${asked.map((name) => `"${name}"`).join(' and ')}, which ${id} does not give.`;
}
