import type { RecordField, Schema } from '~/shared/api';
import { type Entry, entriesOf, propertiesOf } from './FieldValue';
import { isEmpty, isObject, isPlain, kindOf, namesState } from './valueKind';

type Raw = Record<string, unknown>;

export interface FactGroup {
  title: 'properties' | 'times' | 'addresses' | { name: string };
  entries: Entry[];
}

export interface ArrangedRecord {
  states: Entry[];
  texts: Entry[];
  groups: FactGroup[];
  structures: Entry[];
  empty: string[];
}

const FEW_FACTS = 4;
const MOST_STATES = 3;
const MOST_LISTED = 8;

const isFact = ({ value }: Entry) => isPlain(value) || (Array.isArray(value) && value.length <= MOST_LISTED && value.every(isPlain));
const kind = ({ name, value, schema }: Entry) => kindOf(name, value, schema);

export function arrangeRecord(record: Raw, fields: RecordField[], schema: Schema, shownInTitle: string | undefined, hasHeading: boolean): ArrangedRecord {
  const properties = propertiesOf(schema);
  const all: Entry[] = fields.map(({ name, schema: declared }) => ({ name, value: record[name], schema: properties[name] ?? declared, description: declared.description }));
  const filled = all.filter(({ name, value }) => !isEmpty(value) && name !== shownInTitle);
  const facts = filled.filter((entry) => isFact(entry) && kind(entry) !== 'prose');
  const objects = filled.filter((entry) => !isFact(entry));
  const inside = facts.length < FEW_FACTS ? objects.filter(({ value }) => isObject(value)).map((entry) => ({ entry, own: entriesOf(entry.value as Raw, entry.schema) })) : [];
  const groupsInside = inside.map(({ entry, own }) => ({ title: { name: entry.name }, entries: own.filter((one) => !isEmpty(one.value) && isFact(one) && kind(one) !== 'prose') }));
  const taken = (name: string) => groupsInside.find(({ title }) => title.name === name)?.entries.map((entry) => entry.name) ?? [];

  const states = hasHeading ? [...facts, ...groupsInside.flatMap(({ entries }) => entries)].filter((entry) => kind(entry) === 'state' && namesState(entry.name)).slice(0, MOST_STATES) : [];
  const rest = facts.filter((entry) => !states.includes(entry));
  const groups: FactGroup[] = [
    { title: 'properties', entries: rest.filter((entry) => !['time', 'link'].includes(kind(entry))) },
    ...groupsInside.map(({ title, entries }) => ({ title, entries: entries.filter((entry) => !states.includes(entry)) })),
    { title: 'times', entries: rest.filter((entry) => kind(entry) === 'time') },
    { title: 'addresses', entries: rest.filter((entry) => kind(entry) === 'link') },
  ];
  return {
    states,
    texts: filled.filter((entry) => isFact(entry) && kind(entry) === 'prose'),
    groups: groups.filter(({ entries }) => entries.length > 0),
    structures: objects.flatMap((entry) => {
      const shown = taken(entry.name);
      if (shown.length === 0 || !isObject(entry.value)) return [entry];
      const left = Object.entries(entry.value).filter(([name, value]) => !shown.includes(name) && !isEmpty(value));
      return left.length > 0 ? [{ ...entry, value: Object.fromEntries(left) }] : [];
    }),
    empty: all.filter(({ value }) => isEmpty(value)).map(({ name }) => name),
  };
}
