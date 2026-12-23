import type { Schema } from '~/shared/api';
import { kindOf } from './valueKind';

export interface Entry {
  name: string;
  value: unknown;
  schema: Schema;
  description?: string;
}

export interface ArrangedFields {
  readings: Entry[];
  plain: Entry[];
  long: Entry[];
  groups: Entry[];
  empty: Entry[];
}

const LONG_TEXT = 120;
const MOST_STATES = 3;
const MOST_READINGS = 5;

export const isEmpty = (value: unknown) => value === undefined || value === null || value === '' || (Array.isArray(value) && value.length === 0) || (typeof value === 'object' && Object.keys(value as object).length === 0);

const isGroup = (value: unknown) => typeof value === 'object' && value !== null && (!Array.isArray(value) || value.some((item) => typeof item === 'object' && item !== null));
const isLong = (value: unknown) => typeof value === 'string' && (value.length > LONG_TEXT || value.includes('\n'));

export function arrangeFields(entries: Entry[]): ArrangedFields {
  const empty = entries.filter(({ value }) => isEmpty(value));
  const filled = entries.filter((entry) => !empty.includes(entry));
  const groups = filled.filter(({ value }) => isGroup(value));
  const long = filled.filter(({ value }) => isLong(value));
  const simple = filled.filter((entry) => !groups.includes(entry) && !long.includes(entry));
  const ofKind = (...kinds: string[]) => simple.filter(({ value, schema, name }) => !Array.isArray(value) && kinds.includes(kindOf(value, schema, name)));
  const states = ofKind('state').slice(0, MOST_STATES);
  const readings = [...states, ...ofKind('time'), ...ofKind('switch')].slice(0, MOST_READINGS);
  return { readings, plain: simple.filter((entry) => !readings.includes(entry)), long, groups, empty };
}
