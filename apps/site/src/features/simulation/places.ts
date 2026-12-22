import type { Schema } from 'openapi-rest-admin';

export type Fields = Record<string, unknown>;

export const isObject = (value: unknown): value is Fields => typeof value === 'object' && value !== null && !Array.isArray(value);

export const valueAt = (value: unknown, at: string[]): unknown => at.reduce<unknown>((node, field) => (isObject(node) ? node[field] : undefined), value);

export const schemaAt = (schema: Schema | undefined, at: string[]): Schema | undefined =>
  at.reduce<Schema | undefined>((node, field) => node?.properties?.[field] as Schema | undefined, schema);

export function place(value: unknown, at: string[], into: unknown = {}): unknown {
  const [field, ...rest] = at;
  if (field === undefined) return value;
  const target = isObject(into) ? into : {};
  return { ...target, [field]: place(value, rest, target[field]) };
}
