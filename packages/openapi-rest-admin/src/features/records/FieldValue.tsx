import { ChevronRightIcon } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import type { RecordField, Schema } from '~/shared/api';
import { useLanguage, useText } from '~/shared/lib/language';
import { Badge } from '~/shared/ui/badge';
import { Button } from '~/shared/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/shared/ui/collapsible';
import { plainText } from '~/shared/ui/markdown';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/shared/ui/table';

type Raw = Record<string, unknown>;

const MOST_OPEN_LEVELS = 3;
const MOST_ITEMS = 20;

const LINK = /^https?:\/\/\S+$/i;
const EMAIL = /^[^\s@]+@[^\s@]+$/;
const UNIX_TIMES = ['unix-time', 'unixtime'];
const TIME = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);
const isEmpty = (value: unknown) => value === undefined || value === null || value === '';

const itemsOf = (schema: Schema): Schema => (schema.type === 'array' ? ((schema.items ?? {}) as Schema) : {});
const propertiesOf = (schema: Schema) => (schema.properties ?? {}) as Record<string, Schema>;

export function ValueInCell({ value, schema }: { value: unknown; schema: Schema }) {
  const t = useText();
  if (Array.isArray(value)) {
    if (value.length === 0) return <Nothing />;
    return value.some((item) => typeof item === 'object') ? t.items(value.length) : value.join(', ');
  }
  if (isObject(value)) return <span className="font-mono text-xs text-muted-foreground">{JSON.stringify(value)}</span>;
  return <PlainValue value={value} schema={schema} />;
}

export function RecordFields({ record, fields, schema }: { record: Raw; fields: RecordField[]; schema: Schema }) {
  const properties = propertiesOf(schema);
  return (
    <FieldList
      entries={fields.map(({ name, schema: declared }) => ({
        name,
        value: record[name],
        schema: properties[name] ?? declared,
        description: declared.description,
      }))}
    />
  );
}

interface Entry {
  name: string;
  value: unknown;
  schema: Schema;
  description?: string;
}

function FieldList({ entries, level = 0 }: { entries: Entry[]; level?: number }) {
  return (
    <dl className="grid grid-cols-1 @2xl:grid-cols-[minmax(9rem,14rem)_minmax(0,1fr)]">
      {entries.map(({ name, value, schema, description }) => (
        <div key={name} className="group/entry contents">
          <dt
            title={description && plainText(description)}
            className="border-t pt-2.5 pr-6 font-medium wrap-anywhere text-muted-foreground group-first/entry:border-t-0 @2xl:pb-2.5"
          >
            {name}
          </dt>
          <dd className="min-w-0 pt-0.5 pb-2.5 wrap-anywhere @2xl:border-t @2xl:pt-2.5 @2xl:group-first/entry:border-t-0">
            <FullValue value={value} schema={schema} level={level + 1} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function FullValue({ value, schema, level = 0 }: { value: unknown; schema: Schema; level?: number }) {
  const t = useText();
  if (Array.isArray(value)) return <ListValue values={value} schema={itemsOf(schema)} level={level} />;
  if (!isObject(value)) return <PlainValue value={value} schema={schema} />;
  const entries = entriesOf(value, schema);
  if (entries.length === 0) return <Nothing />;
  const fields = (
    <div className="@container rounded-lg border px-3">
      <FieldList entries={entries} level={level} />
    </div>
  );
  return level > MOST_OPEN_LEVELS ? <Closed label={t.fieldCount(entries.length)}>{fields}</Closed> : fields;
}

function Closed({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Collapsible>
      <CollapsibleTrigger render={<Button variant="ghost" size="sm" className="group/trigger -ml-2.5" />}>
        <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
        {label}
      </CollapsibleTrigger>
      <CollapsibleContent>{children}</CollapsibleContent>
    </Collapsible>
  );
}

function ListValue({ values: all, schema, level }: { values: unknown[]; schema: Schema; level: number }) {
  const t = useText();
  const [showsAll, setShowsAll] = useState(false);
  if (all.length === 0) return <Nothing />;
  if (showsAll || all.length <= MOST_ITEMS) return <Items values={all} schema={schema} level={level} />;
  return (
    <div className="flex flex-col items-start gap-1">
      <Items values={all.slice(0, MOST_ITEMS)} schema={schema} level={level} />
      <Button variant="link" className="px-0" onClick={() => setShowsAll(true)}>
        {t.showAll(all.length)}
      </Button>
    </div>
  );
}

function Items({ values, schema, level }: { values: unknown[]; schema: Schema; level: number }) {
  const t = useText();
  if (values.every((value) => typeof value !== 'object' || value === null)) {
    return (
      <ul className="flex flex-col gap-1">
        {values.map((value, index) => (
          <li key={index}>
            <PlainValue value={value} schema={schema} />
          </li>
        ))}
      </ul>
    );
  }
  const names = [...new Set(values.flatMap((value) => (isObject(value) ? Object.keys(value) : [])))];
  const isFlat = names.length <= 6 && values.every((value) => isObject(value) && Object.values(value).every((inner) => typeof inner !== 'object' || inner === null));
  if (!isFlat) {
    return (
      <ol className="flex flex-col gap-3">
        {values.map((value, index) => (
          <li key={index} className="flex flex-col gap-1">
            <span className="text-xs text-muted-foreground">{t.item(index + 1)}</span>
            <FullValue value={value} schema={schema} level={level + 1} />
          </li>
        ))}
      </ol>
    );
  }
  return (
    <div className="w-full rounded-lg border">
      <Table>
        <TableHeader>
          <TableRow>
            {names.map((name) => (
              <TableHead key={name}>{name}</TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {values.map((value, index) => (
            <TableRow key={index}>
              {names.map((name) => (
                <TableCell key={name}>
                  <PlainValue value={(value as Raw)[name]} schema={propertiesOf(schema)[name] ?? {}} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

function PlainValue({ value, schema }: { value: unknown; schema: Schema }) {
  const t = useText();
  if (isEmpty(value)) return <Nothing />;
  if (typeof value === 'boolean') return value ? t.yes : t.no;
  if (typeof value === 'number') {
    if (UNIX_TIMES.includes(schema.format ?? '')) return <Time value={new Date(value * 1000)} raw={String(value)} />;
    return <span className="tabular-nums">{String(value)}</span>;
  }
  const text = String(value);
  if (schema.enum && schema.enum.length > 1) return <Badge variant="secondary">{text}</Badge>;
  if (schema.format === 'date-time' || (!schema.format && TIME.test(text))) {
    const time = new Date(text);
    return Number.isNaN(time.getTime()) ? text : <Time value={time} raw={text} />;
  }
  if (LINK.test(text)) {
    return (
      <a href={text} target="_blank" rel="noreferrer noopener" className="text-primary underline underline-offset-4">
        {text}
      </a>
    );
  }
  if (schema.format === 'email' && EMAIL.test(text)) {
    return (
      <a href={`mailto:${text}`} className="text-primary underline underline-offset-4">
        {text}
      </a>
    );
  }
  return <span className="whitespace-pre-wrap">{text}</span>;
}

function Time({ value, raw }: { value: Date; raw: string }) {
  const language = useLanguage();
  return (
    <time dateTime={value.toISOString()} title={raw} className="tabular-nums">
      {value.toLocaleString(language, { dateStyle: 'medium', timeStyle: 'short' })}
    </time>
  );
}

function Nothing() {
  const t = useText();
  return (
    <span className="text-muted-foreground">
      <span aria-hidden="true">—</span>
      <span className="sr-only">{t.empty}</span>
    </span>
  );
}

function entriesOf(value: Raw, schema: Schema): Entry[] {
  const properties = propertiesOf(schema);
  const names = [...Object.keys(properties).filter((name) => name in value), ...Object.keys(value).filter((name) => !(name in properties))];
  return names.map((name) => ({ name, value: value[name], schema: properties[name] ?? {}, description: properties[name]?.description }));
}
