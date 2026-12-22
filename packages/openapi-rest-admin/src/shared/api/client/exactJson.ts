import type { Schema } from '../openapi';

type Reviver = (key: string, value: unknown, context?: { source?: string }) => unknown;

interface ExactJson {
  parse(text: string, reviver: Reviver): unknown;
  rawJSON(text: string): unknown;
}

const exact = JSON as unknown as ExactJson;
const INTEGER = /^-?\d+$/;

export const isLongInteger = (value: unknown): value is string =>
  typeof value === 'string' && INTEGER.test(value) && !Number.isSafeInteger(Number(value));

export function readJson(text: string): unknown {
  return exact.parse(text, (_, value, context) =>
    typeof value === 'number' && isLongInteger(context?.source) ? context!.source : value,
  );
}

export function writeJson(value: unknown, schema: Schema = {}): string {
  return JSON.stringify(withLongIntegers(value, schema));
}

function withLongIntegers(value: unknown, schema: Schema): unknown {
  if (isLongInteger(value)) return takesNumber(schema) ? exact.rawJSON(value) : value;
  if (Array.isArray(value)) return value.map((item) => withLongIntegers(item, ((schema as { items?: Schema }).items ?? {}) as Schema));
  if (typeof value !== 'object' || value === null || Object.getPrototypeOf(value) !== Object.prototype) return value;
  const properties = propertiesOf(schema);
  const { additionalProperties } = schema;
  const others = typeof additionalProperties === 'object' ? additionalProperties : {};
  return Object.fromEntries(Object.entries(value).map(([name, inner]) => [name, withLongIntegers(inner, (properties[name] ?? others) as Schema)]));
}

function propertiesOf({ properties = {}, anyOf = [], oneOf = [] }: Schema): Record<string, Schema> {
  const ofVariants = [...anyOf, ...oneOf].map((variant) => propertiesOf(variant as Schema));
  return Object.assign({}, ...ofVariants.reverse(), properties);
}

function takesNumber({ type, anyOf, oneOf }: Schema): boolean {
  if (type) return ['integer', 'number'].some((name) => [type].flat().includes(name as never));
  const variants = [...(anyOf ?? []), ...(oneOf ?? [])] as Schema[];
  return variants.some(takesNumber) && !variants.some((variant) => (variant.type as string) === 'string');
}
