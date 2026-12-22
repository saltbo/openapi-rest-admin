import type { Schema } from 'openapi-rest-admin';
import { isObject } from './places';

export function fit(value: unknown, schema: Schema | undefined): unknown {
  if (!schema || value === undefined) return value;
  if (value === null) return null;
  if (value === '' && schema.type !== 'string' && schema.nullable) return null;
  const variants = (schema.oneOf ?? schema.anyOf) as Schema[] | undefined;
  if (variants && !schema.type) return [...variants.filter(({ type }) => isOfType(value, type)), ...variants].map((variant) => fit(value, variant)).find((fitted) => fitted !== undefined);
  if (schema.type === 'object') return fitObject(value, schema);
  if (schema.type === 'array') return fitArray(value, schema.items as Schema);
  if (schema.type === undefined) return value;
  if (typeof value === 'object') return undefined;
  if (schema.type === 'boolean') return { true: true, false: false }[String(value)];
  if (schema.type === 'string') return String(value);
  return value === '' || !Number.isFinite(Number(value)) ? undefined : Number(value);
}

function fitObject(value: unknown, { properties = {}, additionalProperties }: Schema): unknown {
  const isSwitch = typeof value === 'boolean' && (properties.enabled as Schema | undefined)?.type === 'boolean';
  const fields = isSwitch ? { enabled: value } : typeof value === 'string' ? readObject(value) : value;
  if (!isObject(fields)) return undefined;
  const others = isObject(additionalProperties) ? (additionalProperties as Schema) : undefined;
  return Object.fromEntries(Object.entries(fields).map(([name, field]) => [name, fit(field, (properties[name] as Schema | undefined) ?? others)]));
}

function readObject(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function isOfType(value: unknown, type: string | undefined): boolean {
  if (type === 'integer') return Number.isInteger(value);
  if (type === 'array') return Array.isArray(value);
  return type === 'object' ? isObject(value) : typeof value === type;
}

function fitArray(value: unknown, items: Schema | undefined): unknown {
  if (value === '') return [];
  if (isObject(value)) return undefined;
  return [value].flat().map((item) => fit(item, items)).filter((item) => item !== undefined);
}
