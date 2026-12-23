import type { Schema } from '~/shared/api';
import { placeOf } from '~/shared/lib/stable';
import { STATE_MARKS } from '~/shared/ui/marks';

export type ValueKind = 'state' | 'switch' | 'time' | 'date' | 'number' | 'identifier' | 'link' | 'email' | 'text';

const UNIX_TIMES = ['unix-time', 'unixtime'];
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const LINK = /^https?:\/\/\S+$/i;
const EMAIL = /^[^\s@]+@[^\s@]+$/;
const CODES = ['uuid', 'ipv4', 'ipv6', 'hostname', 'byte'];
const CODE = /^(?=.*\d)(?:[0-9a-f]{8}-[0-9a-f-]{27}|[0-9a-f]{12,}|\d{1,3}(?:\.\d{1,3}){3}(?:\/\d+)?)$/i;
const IDENTIFYING = /(^|[._-])(id|uid|uuid|sha|digest)$|[a-z](Id|Uid|Uuid|UID|ID)$/;
const STATE = /(^|[._-])(status|state|phase)$|[a-z](Status|State|Phase)$/;
const WORD = /^[\w-]{1,24}$/;

export const lastOf = (name: string) => name.split('.').at(-1)!;

const isTime = (schema: Schema) => schema.format === 'date-time' || UNIX_TIMES.includes(schema.format ?? '');

export function kindOf(value: unknown, schema: Schema, name = ''): ValueKind {
  if (typeof value === 'boolean') return 'switch';
  if (typeof value === 'number') return UNIX_TIMES.includes(schema.format ?? '') ? 'time' : IDENTIFYING.test(name) ? 'identifier' : 'number';
  const text = String(value);
  if (schema.enum && schema.enum.length > 1) return 'state';
  if (schema.format === 'date-time' || (!schema.format && TIME.test(text))) return Number.isNaN(Date.parse(text)) ? 'text' : 'time';
  if (DATE.test(text)) return 'date';
  if (LINK.test(text)) return 'link';
  if (schema.format === 'email' && EMAIL.test(text)) return 'email';
  if (CODES.includes(schema.format ?? '') || CODE.test(text) || (IDENTIFYING.test(name) && !/\s/.test(text))) return 'identifier';
  return STATE.test(name) && WORD.test(text) ? 'state' : 'text';
}

export function isNumberColumn(schema: Schema, name: string): boolean {
  return ['integer', 'number'].includes(String(schema.type)) && !schema.enum && !isTime(schema) && !IDENTIFYING.test(name);
}

export function stateMarkOf(value: string, schema: Schema): number {
  const place = schema.enum?.indexOf(value) ?? -1;
  return place < 0 ? placeOf(value, STATE_MARKS) : place % STATE_MARKS;
}

export const timeOf = (value: unknown): Date => new Date(typeof value === 'number' ? value * 1000 : String(value));
