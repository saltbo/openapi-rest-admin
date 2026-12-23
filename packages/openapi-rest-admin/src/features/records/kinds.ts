import type { Schema } from '~/shared/api';

export type Kind = 'empty' | 'state' | 'switch' | 'time' | 'number' | 'identifier' | 'address' | 'mail' | 'long' | 'text' | 'object' | 'list';

export const UNIX_TIMES = ['unix-time', 'unixtime'];
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;
const LINK = /^https?:\/\/\S+$/i;
const EMAIL = /^[^\s@]+@[^\s@]+$/;
const STATE = /(^|[_.-]|[a-z](?=S))(status|phase)$/i;
const MAY_BE_PLACE = /(^|[_.-]|[a-z](?=S))state$/i;
const LOWER_WORDS = /^[a-z][a-z_ -]*$/;
const IDENTIFIER = /(^|[_.-])(id|sha|uid|uuid|guid|hash|digest|checksum|fingerprint)$|[a-z](Id|ID|Uid|UID|Sha|Hash)$/;
const LONG = 80;

export const isTime = ({ format }: Schema, value?: unknown): boolean =>
  ['date-time', 'date', ...UNIX_TIMES].includes(format ?? '') || (!format && typeof value === 'string' && TIME.test(value));

export const isEmpty = (value: unknown): boolean =>
  value === undefined || value === null || value === '' || (typeof value === 'object' && !(value instanceof File) && Object.keys(value).length === 0);

export const isStateText = (name: string, value: unknown): boolean =>
  typeof value === 'string' && value.length < 40 && (STATE.test(name) || (MAY_BE_PLACE.test(name) && LOWER_WORDS.test(value)));

export function kindOf(name: string, schema: Schema, value: unknown): Kind {
  if (isEmpty(value)) return 'empty';
  if (Array.isArray(value)) return 'list';
  if (typeof value === 'object') return 'object';
  if (typeof value === 'boolean') return 'switch';
  if (isTime(schema, value)) return 'time';
  if (typeof value === 'string' && LINK.test(value)) return 'address';
  if ((schema.enum && schema.enum.length > 1) || isStateText(name, value)) return 'state';
  if (IDENTIFIER.test(name) || schema.format === 'uuid') return 'identifier';
  if (typeof value === 'number') return 'number';
  const text = String(value);
  if (schema.format === 'email' && EMAIL.test(text)) return 'mail';
  return text.length > LONG || text.includes('\n') ? 'long' : 'text';
}
