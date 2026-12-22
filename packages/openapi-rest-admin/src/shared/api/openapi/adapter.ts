import Ajv, { type ErrorObject } from 'ajv';
import adapterSchema from '../../../../adapter.schema.json';
import type { ActionRule, Adapter, DefaultRules, QueryValues, ResourceRules, SecuritySchemeRule } from '../../../../adapter.d.ts';
import { describeErrors } from './describeErrors';
import { escapePointer } from './pointer';
import type { DocumentProblem } from './types';

export interface Placed<T> {
  value: T;
  at: string;
}

type Members<T> = { [Name in keyof T]?: Placed<Exclude<T[Name], undefined>> };

export type DefaultSettings = Members<Omit<DefaultRules, 'fields' | 'query'>> & {
  fields: Members<NonNullable<DefaultRules['fields']>>;
  query: Record<string, Placed<QueryValues[string]>>;
};

export type ResourceSettings = Members<Omit<ResourceRules, 'fields' | 'operations' | 'actions'>> & {
  fields: Members<NonNullable<ResourceRules['fields']>>;
  operations: Members<NonNullable<ResourceRules['operations']>>;
  actions: Record<string, Placed<ActionRule | null>>;
};

export interface Adaptation {
  securitySchemes: Record<string, SecuritySchemeRule | null>;
  first: { id: string; at: string }[];
  leaveOut: { pattern: string; reason: string; at: string }[];
  defaults: DefaultSettings;
  resources: Map<string, Placed<ResourceSettings>>;
}

export class AdapterError extends Error {
  constructor(readonly problems: DocumentProblem[]) {
    super(`The adapter does not fit:\n${problems.map(({ at, message }) => `${at}: ${message}`).join('\n')}`);
    this.name = 'AdapterError';
  }
}

const EXTENSION = 'x-admin-';
const DEFAULT_GROUPS = ['fields', 'query'];
const RESOURCE_GROUPS = ['fields', 'operations', 'actions'];

const validate = new Ajv({ allErrors: true, allowUnionTypes: true, strictRequired: false }).compile<Adapter>(adapterSchema);

export function readAdaptation(root: Record<string, unknown>, configured: unknown): Adaptation {
  const extensions = Object.entries(root).filter(([name]) => name.startsWith(EXTENSION));
  const inDocument = Object.fromEntries(extensions.map(([name, value]) => [name.slice(EXTENSION.length), value]));
  const sources = [
    ...(extensions.length > 0 ? [{ adapter: inDocument, prefix: `document#/${EXTENSION}` }] : []),
    ...(configured === undefined ? [] : [{ adapter: configured, prefix: 'adapter#/' }]),
  ];
  const problems = sources.flatMap(({ adapter, prefix }) => (validate(adapter) ? [] : describeErrors(validate.errors!, prefix, explainPattern)));
  if (problems.length > 0) throw new AdapterError(problems);

  return sources
    .map(({ adapter, prefix }) => placeRules(adapter as Adapter, prefix))
    .reduce(combine, { securitySchemes: {}, first: [], leaveOut: [], defaults: placeMembers({}, '', DEFAULT_GROUPS), resources: new Map() });
}

const explainPattern = ({ propertyName }: ErrorObject) =>
  propertyName === undefined ? 'This must be a method and an address, such as "GET /pets".' : `The address "${propertyName}" must start with "/".`;

function placeRules({ securitySchemes = {}, first = [], leaveOut = {}, defaults = {}, resources = {} }: Adapter, prefix: string): Adaptation {
  return {
    securitySchemes,
    first: first.map((id, index) => ({ id, at: `${prefix}first/${index}` })),
    leaveOut: Object.entries(leaveOut).map(([pattern, reason]) => ({ pattern, reason, at: `${prefix}leaveOut/${escapePointer(pattern)}` })),
    defaults: placeMembers(defaults, `${prefix}defaults`, DEFAULT_GROUPS),
    resources: new Map(
      Object.entries(resources).map(([address, rules]) => {
        const at = `${prefix}resources/${escapePointer(address)}`;
        return [address, { value: placeMembers(rules, at, RESOURCE_GROUPS), at }];
      }),
    ),
  };
}

function placeMembers<T>(rules: object, at: string, groups: string[]): T {
  const placed = Object.entries(rules).map(([name, value]) => [
    name,
    groups.includes(name) ? placeMembers(value, `${at}/${name}`, []) : { value, at: `${at}/${escapePointer(name)}` },
  ]);
  return { ...Object.fromEntries(groups.map((group) => [group, {}])), ...Object.fromEntries(placed) } as T;
}

function combine(lower: Adaptation, upper: Adaptation): Adaptation {
  const resources = new Map(lower.resources);
  for (const [address, { value, at }] of upper.resources) {
    const known = resources.get(address);
    resources.set(address, { at, value: known ? overlay(known.value, value, RESOURCE_GROUPS) : value });
  }
  return {
    securitySchemes: { ...lower.securitySchemes, ...upper.securitySchemes },
    first: upper.first.length > 0 ? upper.first : lower.first,
    leaveOut: [...lower.leaveOut, ...upper.leaveOut],
    defaults: overlay(lower.defaults, upper.defaults, DEFAULT_GROUPS),
    resources,
  };
}

function overlay<T extends object>(lower: T, upper: T, groups: string[]): T {
  const merged = groups.map((group) => [group, { ...lower[group as keyof T], ...upper[group as keyof T] }]);
  return { ...lower, ...upper, ...Object.fromEntries(merged) };
}
