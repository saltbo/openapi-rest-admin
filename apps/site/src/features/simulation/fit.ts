import type { Schema } from 'openapi-rest-admin';
import { isObject } from './places';

export function fit(value: unknown, schema: Schema | undefined): unknown {
  if (!schema || value === undefined) return value;
  if (value === null) return null;
  if (value === '' && schema.type !== 'string' && schema.nullable) return null;
  const variants = (schema.oneOf ?? schema.anyOf) as Schema[] | undefined;
  if (variants && !schema.type) return variants.map((variant) => fit(value, variant)).find((fitted) => fitted !== undefined);
  if (schema.type === 'object') return fitObject(value, schema);
  if (schema.type === 'array') return fitArray(value, schema.items as Schema);
  if (schema.type === undefined) return value;
  if (typeof value === 'object') return undefined;
  if (schema.type === 'boolean') return { true: true, false: false }[String(value)];
  if (schema.type === 'string') return String(value);
  return value === '' || !Number.isFinite(Number(value)) ? undefined : Number(value);
}

function fitObject(value: unknown, { properties = {}, additionalProperties }: Schema): unknown {
  const fields = typeof value === 'string' && value.startsWith('{') ? JSON.parse(value) : value;
  if (!isObject(fields)) return undefined;
  const others = isObject(additionalProperties) ? (additionalProperties as Schema) : undefined;
  return Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, fit(field, (properties[name] as Schema | undefined) ?? others)]));
}

function fitArray(value: unknown, items: Schema | undefined): unknown {
  if (value === '') return [];
  if (isObject(value)) return undefined;
  return [value].flat().map((item) => fit(item, items)).filter((item) => item !== undefined);
}
