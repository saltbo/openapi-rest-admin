import Ajv, { type ErrorObject } from 'ajv';
import adapterSchema from '../../../../adapter.schema.json';
import type { ActionRule, Adapter, DefaultRules, QueryValues, ResourceRules } from '../../../../adapter.d.ts';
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
  actions: Record<string, Placed<ActionRule>>;
};

export interface Adaptation {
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

const escaped = (name: string) => name.replace(/~/g, '~0').replace(/\//g, '~1');

export function readAdaptation(root: Record<string, unknown>, configured: unknown): Adaptation {
  const extensions = Object.entries(root).filter(([name]) => name.startsWith(EXTENSION));
  const inDocument = Object.fromEntries(extensions.map(([name, value]) => [name.slice(EXTENSION.length), value]));
  const sources = [
    ...(extensions.length > 0 ? [{ adapter: inDocument, prefix: `document#/${EXTENSION}` }] : []),
    ...(configured === undefined ? [] : [{ adapter: configured, prefix: 'adapter#/' }]),
  ];
  const problems = sources.flatMap(({ adapter, prefix }) => (validate(adapter) ? [] : describeErrors(validate.errors!, prefix)));
  if (problems.length > 0) throw new AdapterError(problems);

  return sources
    .map(({ adapter, prefix }) => placeRules(adapter as Adapter, prefix))
    .reduce(combine, { defaults: placeMembers({}, '', DEFAULT_GROUPS), resources: new Map() });
}

function placeRules({ defaults = {}, resources = {} }: Adapter, prefix: string): Adaptation {
  return {
    defaults: placeMembers(defaults, `${prefix}defaults`, DEFAULT_GROUPS),
    resources: new Map(
      Object.entries(resources).map(([address, rules]) => {
        const at = `${prefix}resources/${escaped(address)}`;
        return [address, { value: placeMembers(rules, at, RESOURCE_GROUPS), at }];
      }),
    ),
  };
}

function placeMembers<T>(rules: object, at: string, groups: string[]): T {
  const placed = Object.entries(rules).map(([name, value]) => [
    name,
    groups.includes(name) ? placeMembers(value, `${at}/${name}`, []) : { value, at: `${at}/${escaped(name)}` },
  ]);
  return { ...Object.fromEntries(groups.map((group) => [group, {}])), ...Object.fromEntries(placed) } as T;
}

function combine(lower: Adaptation, upper: Adaptation): Adaptation {
  const resources = new Map(lower.resources);
  for (const [address, { value, at }] of upper.resources) {
    const known = resources.get(address);
    resources.set(address, { at, value: known ? overlay(known.value, value, RESOURCE_GROUPS) : value });
  }
  return { defaults: overlay(lower.defaults, upper.defaults, DEFAULT_GROUPS), resources };
}

function overlay<T extends object>(lower: T, upper: T, groups: string[]): T {
  const merged = groups.map((group) => [group, { ...lower[group as keyof T], ...upper[group as keyof T] }]);
  return { ...lower, ...upper, ...Object.fromEntries(merged) };
}

function describeErrors(errors: ErrorObject[], prefix: string): DocumentProblem[] {
  return errors
    .filter(({ keyword }) => keyword !== 'if' && keyword !== 'propertyNames')
    .map((error) => {
      const place = error.instancePath.slice(1);
      switch (error.keyword) {
        case 'additionalProperties':
          return { at: `${prefix}${place && `${place}/`}${escaped(error.params.additionalProperty)}`, message: 'This name is not known here.' };
        case 'required':
          return { at: `${prefix}${place && `${place}/`}${error.params.missingProperty}`, message: 'This is missing.' };
        case 'type':
          return { at: `${prefix}${place}`, message: `This must be ${[error.params.type].flat().join(' or ')}.` };
        case 'const':
          return { at: `${prefix}${place}`, message: `This must be ${error.params.allowedValue}.` };
        case 'enum':
          return { at: `${prefix}${place}`, message: `This must be one of ${error.params.allowedValues.join(', ')}.` };
        case 'pattern':
          return { at: `${prefix}${place}`, message: error.propertyName === undefined ? 'This must be a method and an address, such as "GET /pets".' : `The address "${error.propertyName}" must start with "/".` };
        default:
          return { at: `${prefix}${place}`, message: `This ${error.message}.` };
      }
    });
}
