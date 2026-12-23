import type { Schema } from '~/shared/api';

export type ValueKind = 'empty' | 'state' | 'choice' | 'yes-no' | 'time' | 'number' | 'identifier' | 'link' | 'email' | 'prose' | 'text';

const STATES = ['status', 'state', 'phase'];
const IDENTIFIES = /([a-z0-9]I[dD]s?|(^|[_\-])(ids?|uid|sha\d*|ID)|[uU][uU][iI][dD]|[gG][uU][iI][dD]|[hH]ash|[dD]igest|[eE]tag|[fF]ingerprint)$/;
const OPAQUE = /^(?=.*\d)(?=.*[a-z])[\w\-]{16,}$/i;
const LINK = /^https?:\/\/\S+$/i;
const EMAIL = /^[^\s@]+@[^\s@]+$/;
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const UNIX_TIMES = ['unix-time', 'unixtime'];
const LONG_NAMES = ['description', 'body', 'content', 'notes', 'comment', 'message', 'bio', 'summary'];
const LONGEST_FACT = 80;
const LONGEST_STATE = 32;

export const isObject = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
export const isPlain = (value: unknown): boolean => typeof value !== 'object' || value === null;
export const isEmpty = (value: unknown): boolean =>
  value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0) || (isObject(value) && Object.keys(value).length === 0);

export const PART_OF_ADDRESS = 'part-of-address';

const lastOf = (name: string) => name.slice(name.lastIndexOf('.') + 1);

export const namesState = (name: string): boolean => STATES.includes(lastOf(name).toLowerCase());
export const namesIdentifier = (name: string): boolean => IDENTIFIES.test(lastOf(name));

export function kindOf(name: string, value: unknown, schema: Schema): ValueKind {
  if (isEmpty(value)) return 'empty';
  if (typeof value === 'boolean') return 'yes-no';
  if (typeof value === 'number') {
    if (UNIX_TIMES.includes(schema.format ?? '')) return 'time';
    return namesIdentifier(name) ? 'identifier' : 'number';
  }
  const text = String(value);
  if (namesState(name) && schema.format !== PART_OF_ADDRESS && text.length <= LONGEST_STATE && !text.includes('\n')) return 'state';
  if (schema.enum && schema.enum.length > 1) return 'choice';
  if (schema.format === 'date-time' || (!schema.format && TIME.test(text))) return Number.isNaN(Date.parse(text)) ? 'text' : 'time';
  if (LINK.test(text)) return 'link';
  if (schema.format === 'email' && EMAIL.test(text)) return 'email';
  if (schema.format === 'uuid' || (namesIdentifier(name) && !/\s/.test(text)) || OPAQUE.test(text)) return 'identifier';
  if (text.includes('\n') || text.length > LONGEST_FACT || (LONG_NAMES.includes(lastOf(name).toLowerCase()) && /\s/.test(text))) return 'prose';
  return 'text';
}

export const isQuantity = (name: string, { type, format, enum: choices }: Schema): boolean =>
  (type === 'integer' || type === 'number') && !UNIX_TIMES.includes(format ?? '') && !choices && !namesIdentifier(name);

export function leavesOf(value: unknown): number {
  if (isPlain(value)) return 1;
  return Object.values(value as object).reduce<number>((count, inner) => count + leavesOf(inner), 0);
}
