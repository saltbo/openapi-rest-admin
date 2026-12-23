import type { ReactNode } from 'react';
import type { RecordField, Schema } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { FieldName } from '~/shared/ui/field-name';
import { Closed, type Entry, FieldList, FullValue, InnerFields, LinkFields, propertiesOf } from './FieldValue';
import { kindOf } from './kinds';

type Raw = Record<string, unknown>;

const FEW = 10;
const LEAST_OF_A_KIND = 3;

interface RecordDetailsProps {
  record: Raw;
  fields: RecordField[];
  schema: Schema;
}

export function RecordDetails({ record, fields, schema }: RecordDetailsProps) {
  const t = useText();
  const properties = propertiesOf(schema);
  const entries = fields.map(({ name, schema: declared }): Entry => ({ name, value: record[name], schema: properties[name] ?? declared, description: declared.description }));
  const { about, dates, numbers, switches, inside, links, empty } = groupsOf(entries);
  const named = [
    { title: t.about, entries: about },
    { title: t.dates, entries: dates },
    { title: t.numbers, entries: numbers },
    { title: t.switches, entries: switches },
  ].filter((group) => group.entries.length > 0);
  const isSingle = named.length + inside.length + links.length + empty.length === 1;
  return (
    <div className="@container flex flex-col gap-9">
      {named.map((group) => (
        <Group key={group.title} title={isSingle ? undefined : group.title}>
          <FieldList entries={group.entries} />
        </Group>
      ))}
      {inside.map(({ name, value, schema: held }) => (
        <Group key={name} title={<FieldName name={name} />}>
          {Array.isArray(value) ? <FullValue name={name} value={value} schema={held} level={1} /> : <InnerFields value={value as Raw} schema={held} />}
        </Group>
      ))}
      {links.length > 0 && (
        <Group title={t.links}>
          <LinkFields entries={links} />
        </Group>
      )}
      {empty.length > 0 && (
        <Group title={isSingle ? undefined : t.notFilledIn}>
          <Closed label={t.fieldCount(empty.length)}>
            <FieldList entries={empty} />
          </Closed>
        </Group>
      )}
    </div>
  );
}

function Group({ title, children }: { title?: ReactNode; children: ReactNode }) {
  if (!title) return children;
  return (
    <section className="grid grid-cols-1 gap-x-8 gap-y-3 @4xl:grid-cols-[10rem_minmax(0,1fr)]">
      <h2 className="text-base font-semibold wrap-anywhere">{title}</h2>
      <div className="@container min-w-0">{children}</div>
    </section>
  );
}

function groupsOf(entries: Entry[]) {
  const kinds = new Map(entries.map((entry) => [entry, kindOf(entry.name, entry.schema, entry.value)]));
  const of = (...wanted: string[]) => entries.filter((entry) => wanted.includes(kinds.get(entry)!));
  const inside = entries.filter(
    ({ value }) => typeof value === 'object' && value !== null && Object.values(value).length > 0 && (!Array.isArray(value) || value.some((item) => typeof item === 'object')),
  );
  const empty = of('empty');
  const plain = entries.filter((entry) => !inside.includes(entry) && !empty.includes(entry));
  const apart = (kind: string) => {
    const found = of(kind);
    return plain.length > FEW && found.length >= LEAST_OF_A_KIND ? found : [];
  };
  const [dates, numbers, switches, links] = ['time', 'number', 'switch', 'address'].map(apart);
  const taken = new Set([...dates, ...numbers, ...switches, ...links]);
  const isBareEmpty = empty.length > 0 && plain.length + inside.length + empty.length <= FEW;
  const about = entries.filter((entry) => (plain.includes(entry) && !taken.has(entry)) || (isBareEmpty && empty.includes(entry)));
  return { about, dates, numbers, switches, inside, links, empty: isBareEmpty ? [] : empty };
}
