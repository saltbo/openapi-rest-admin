import type { ActionRule, OperationRule, QueryValues } from '../../../../adapter.d.ts';
import { type Adaptation, AdapterError, type DefaultSettings, type Placed, type ResourceSettings } from './adapter';
import { type Address, parseAddress, recordParametersOf } from './addresses';
import type { ApiOperation, DocumentProblem, OperationRole, ResourceAction } from './types';

type Named = Partial<Record<OperationRole, ApiOperation>>;

export interface Declaration {
  id: string;
  at: string;
  address: Address;
  settings: ResourceSettings;
  list: ApiOperation;
  named: Named;
  actions: ResourceAction[];
}

const NOTHING: ResourceSettings = { fields: {}, operations: {}, actions: {} };
const READING = ['GET', 'HEAD', 'QUERY'];
const signatureOf = ({ method, path }: ApiOperation) => `${method} ${path}`;

export class AdapterRules {
  readonly defaults: DefaultSettings;
  readonly declarations: Declaration[] = [];
  private readonly problems: DocumentProblem[] = [];
  private readonly fitting = new Set<string>();
  private readonly conventional: { at: string; name: string }[] = [];
  private readonly owners = new Map<ApiOperation, string>();
  private readonly hiddenKeys = new Set<string>();
  private readonly bySignature: Map<string, ApiOperation>;

  constructor(private readonly adaptation: Adaptation, private readonly operations: ApiOperation[]) {
    this.defaults = adaptation.defaults;
    this.bySignature = new Map(operations.map((operation) => [signatureOf(operation), operation]));
    const keys = new Map<string, string>();
    for (const [id, { value, at }] of adaptation.resources) {
      const address = parseAddress(id);
      const same = keys.get(address.key);
      if (same !== undefined) this.report(at, `This is the same address as ${same}.`);
      else this.declare(id, at, address, value);
      keys.set(address.key, id);
    }
  }

  settingsOf(id: string): ResourceSettings {
    return this.adaptation.resources.get(id)?.value ?? NOTHING;
  }

  isNamed(operation: ApiOperation): boolean {
    return this.owners.has(operation);
  }

  hides(operation: ApiOperation, collectionKey: string): boolean {
    return this.hiddenKeys.has(this.owners.get(operation) ?? collectionKey);
  }

  choose<T, R>(own: Placed<T> | undefined, shared: Placed<T> | undefined, fit: (value: T) => R | string): R | undefined {
    if (own) {
      const result = fit(own.value);
      if (typeof result !== 'string') return result;
      this.report(own.at, result);
      return undefined;
    }
    if (!shared) return undefined;
    const result = fit(shared.value);
    if (typeof result === 'string') return undefined;
    this.fitting.add(shared.at);
    return result;
  }

  chooseNames(own: Placed<string[]> | undefined, shared: Placed<string[]> | undefined, known: string[]): string[] {
    const placed = own ?? shared;
    if (!placed) return [];
    return placed.value.filter((name, index) => {
      const at = `${placed.at}/${index}`;
      if (known.includes(name)) this.fitting.add(at);
      else if (own) this.report(at, `The record has no field "${name}".`);
      return known.includes(name);
    });
  }

  queryOf(operation: ApiOperation, own: QueryValues = {}, at = ''): QueryValues {
    const known = operation.parameters.filter((parameter) => parameter.in === 'query').map((parameter) => parameter.name);
    for (const name of Object.keys(own)) {
      if (!known.includes(name)) this.report(`${at}/${name}`, `${signatureOf(operation)} has no query parameter "${name}".`);
    }
    const shared = Object.entries(this.defaults.query).filter(([name]) => known.includes(name));
    for (const [, { at: place }] of shared) this.fitting.add(place);
    return { ...Object.fromEntries(shared.map(([name, { value }]) => [name, value])), ...own };
  }

  queriesOf(id: string, operations: Named): Partial<Record<OperationRole, QueryValues>> {
    const rules = this.settingsOf(id).operations;
    for (const role of Object.keys(rules) as OperationRole[]) {
      const { value } = rules[role]!;
      const namesNone = value !== null && typeof value === 'object' && value.operation === undefined;
      if (namesNone && !operations[role]) {
        this.report(rules[role]!.at, `By the conventions this resource has no ${role} operation. Name one in "operation".`);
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

  report(at: string, message: string): void {
    this.problems.push({ at, message });
  }

  finish(): void {
    const { fields, query, ...single } = this.defaults;
    const shared: { at: string }[] = [
      ...Object.values(single).filter((placed) => placed !== undefined),
      ...Object.values(query),
      ...Object.values(fields).flatMap(({ value, at }) => value.map((_, index) => ({ at: `${at}/${index}` }))),
    ];
    for (const { at } of shared) {
      if (!this.fitting.has(at)) this.report(at, 'No resource of this document fits this rule.');
    }
    for (const { at, name } of this.conventional) {
      if (!this.fitting.has(at)) this.report(at, `By the conventions this resource has no action "${name}". Name one in "operation".`);
    }
    if (this.problems.length > 0) throw new AdapterError(this.problems);
  }

  private declare(id: string, at: string, address: Address, settings: ResourceSettings): void {
    const named: Named = {};
    for (const [role, { value, at: place }] of Object.entries(settings.operations) as [OperationRole, Placed<OperationRule | null>][]) {
      const signature = typeof value === 'string' ? value : value?.operation;
      if (signature === undefined) continue;
      const operation = this.claim(signature, typeof value === 'string' ? place : `${place}/operation`, id, address);
      if (operation && this.asksForRecord(id, operation, role, place)) named[role] = operation;
    }
    const actions = Object.entries(settings.actions).flatMap(([name, placed]) => this.readAction(id, address, name, placed));
    if (settings.hidden?.value) this.hiddenKeys.add(address.key);

    const list = named.list ?? this.bySignature.get(`GET ${id}`);
    if (list) {
      if (!settings.hidden?.value) this.declarations.push({ id, at, address, settings, list, named, actions });
    } else if (!settings.operations.list) {
      this.report(at, `The document has no operation "GET ${id}". Name the one that lists these records in "operations", under "list".`);
    }
  }

  private readAction(id: string, address: Address, name: string, { value, at }: Placed<ActionRule | null>): ResourceAction[] {
    if (!value?.operation) {
      this.conventional.push({ at, name });
      return [];
    }
    const operation = this.claim(value.operation, `${at}/operation`, id, address);
    if (!operation) return [];
    const asked = recordParametersOf(id, operation.path);
    if (asked.length > 1) this.report(`${at}/operation`, tooManyValues(operation, asked, id));
    return [{
      name,
      title: value.title ?? operation.summary ?? name,
      operation,
      query: this.queryOf(operation, value.query, `${at}/query`),
      onRecord: asked.length > 0,
    }];
  }

  private claim(signature: string, at: string, id: string, address: Address): ApiOperation | undefined {
    const operation = this.bySignature.get(signature);
    if (!operation) {
      this.report(at, `The document has no operation "${signature}".${this.suggest(signature)}`);
      return undefined;
    }
    const owner = this.owners.get(operation);
    if (owner !== undefined && owner !== address.key) {
      this.report(at, `${signature} is already named for another resource, and an operation belongs to one resource.`);
      return undefined;
    }
    this.owners.set(operation, address.key);
    return operation;
  }

  private asksForRecord(id: string, operation: ApiOperation, role: OperationRole, at: string): boolean {
    const asked = recordParametersOf(id, operation.path);
    const allowed = role === 'list' || role === 'create' ? 0 : 1;
    if (asked.length > allowed) this.report(at, tooManyValues(operation, asked, id));
    else if ((role === 'list' || role === 'read') && !READING.includes(operation.method)) this.report(at, `${signatureOf(operation)} may change something, and the admin sends this request on its own. Name an operation that only reads.`);
    else if (role === 'read' && asked.length === 0) this.report(at, `The address of ${signatureOf(operation)} does not say which record to read.`);
    else return true;
    return false;
  }

  private suggest(signature: string): string {
    const path = signature.slice(signature.indexOf(' ') + 1);
    const { key } = parseAddress(path);
    const near = this.operations.filter((operation) => parseAddress(operation.path).key === key).map(signatureOf);
    return near.length > 0 ? ` At this address it has ${near.join(', ')}.` : '';
  }
}

function tooManyValues(operation: ApiOperation, asked: string[], id: string): string {
  return `The address of ${signatureOf(operation)} asks for ${asked.map((name) => `"${name}"`).join(' and ')}, which ${id} does not give.`;
}
