import { cn } from 'cn';
import { ChevronRightIcon } from 'lucide-react';
import { Fragment, type ReactNode, useState } from 'react';
import type { RecordField, Schema } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/shared/ui/collapsible';
import { plainText } from '~/shared/ui/markdown';
import { StateMark, SwitchMark } from '~/shared/ui/marks';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/shared/ui/table';
import { arrangeFields, type Entry, isEmpty as isEmptyValue } from './arrangeFields';
import { isNumberColumn, kindOf, lastOf, stateMarkOf, timeOf } from './valueKind';

type Raw = Record<string, unknown>;

const MOST_OPEN_LEVELS = 3;
const MOST_ITEMS = 20;

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);
const isEmpty = (value: unknown) => value === undefined || value === null || value === '';

const itemsOf = (schema: Schema): Schema => (schema.type === 'array' ? ((schema.items ?? {}) as Schema) : {});
const propertiesOf = (schema: Schema) => (schema.properties ?? {}) as Record<string, Schema>;

export function ValueInCell({ value, schema, name, isIdentifying }: { value: unknown; schema: Schema; name: string; isIdentifying?: boolean }) {
  const t = useText();
  if (Array.isArray(value)) {
    if (value.length === 0) return <Nothing />;
    return value.some((item) => typeof item === 'object') ? <span className="text-muted-foreground">{t.items(value.length)}</span> : value.join(', ');
  }
  if (isObject(value)) return <span className="font-mono text-xs text-muted-foreground">{JSON.stringify(value)}</span>;
  const shown = <PlainValue value={value} schema={schema} name={lastOf(name)} isQuiet />;
  return isIdentifying ? <span className="font-mono text-xs">{shown}</span> : shown;
}

interface RecordFieldsProps {
  record: Raw;
  fields: RecordField[];
  schema: Schema;
  leavesOut?: string[];
}

export function RecordFields({ record, fields, schema, leavesOut = [] }: RecordFieldsProps) {
  const t = useText();
  const properties = propertiesOf(schema);
  const entries = fields.map(({ name, schema: declared }) => ({
    name,
    value: record[name],
    schema: properties[name] ?? declared,
    description: declared.description,
  }));
  const { readings, plain, long, groups, empty } = arrangeFields(entries.filter(({ name }) => !leavesOut.includes(name)));
  return (
    <div className="@container/fields flex flex-col">
      {readings.length > 0 && (
        <dl className="flex flex-wrap border-b bg-muted">
          {readings.map(({ name, value, schema: declared, description }) => (
            <div key={name} className="flex min-w-fit flex-[1_0_7rem] flex-col gap-0.5 border-r px-4 py-2.5 last:border-r-0">
              <dt title={description && plainText(description)} className="text-xs text-muted-foreground wrap-anywhere">
                <FieldName name={name} />
              </dt>
              <dd className="font-medium wrap-anywhere">
                <PlainValue value={value} schema={declared} name={name} />
              </dd>
            </div>
          ))}
        </dl>
      )}
      {long.map(({ name, value, schema: declared, description }) => (
        <dl key={name} className="flex flex-col gap-1 border-b px-4 py-3">
          <dt title={description && plainText(description)} className="text-muted-foreground">
            <FieldName name={name} />
          </dt>
          <dd className="max-w-prose wrap-anywhere">
            <LongText text={String(value)} schema={declared} name={name} />
          </dd>
        </dl>
      ))}
      {plain.length > 0 && (
        <div className="px-4 py-2">
          <FieldList entries={plain} isInColumns />
        </div>
      )}
      {groups.map(({ name, value, schema: declared, description }) => (
        <Group key={name} name={name} description={description} count={Array.isArray(value) ? t.items(value.length) : t.fieldCount(Object.keys(value as Raw).length)}>
          <FullValue value={value} schema={declared} name={name} level={1} />
        </Group>
      ))}
      {empty.length > 0 && (
        <Collapsible className="border-b px-2 py-1">
          <CollapsibleTrigger render={<Button variant="ghost" className="group/trigger px-2 font-normal text-muted-foreground aria-expanded:bg-transparent" />}>
            <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
            {t.emptyFields(empty.length)}
          </CollapsibleTrigger>
          <CollapsibleContent>
            <div className="px-2">
              <EmptyNames entries={empty} />
            </div>
          </CollapsibleContent>
        </Collapsible>
      )}
    </div>
  );
}

function EmptyNames({ entries }: { entries: Entry[] }) {
  return (
    <ul className="flex flex-wrap gap-x-4 gap-y-1 pt-1 pb-2 pl-5.5 text-muted-foreground">
      {entries.map(({ name, description }) => (
        <li key={name} title={description && plainText(description)}>
          {name}
        </li>
      ))}
    </ul>
  );
}

function FieldName({ name }: { name: string }) {
  return name.split(/(?<=[_.-])|(?<=[a-z])(?=[A-Z])/).map((part, place) => (
    <Fragment key={place}>
      {place > 0 && <wbr />}
      {part}
    </Fragment>
  ));
}

const SHORTENED = 600;

function LongText({ text, schema, name }: { text: string; schema: Schema; name: string }) {
  const t = useText();
  const [showsAll, setShowsAll] = useState(false);
  const isCut = !showsAll && text.length > SHORTENED;
  return (
    <>
      <PlainValue value={isCut ? `${text.slice(0, SHORTENED)}…` : text} schema={schema} name={name} />
      {isCut && (
        <Button variant="link" className="follow block h-7 px-0 text-foreground" onClick={() => setShowsAll(true)}>
          {t.showAllText}
        </Button>
      )}
    </>
  );
}

function Group({ name, description, count, children }: { name: string; description?: string; count: string; children: ReactNode }) {
  return (
    <Collapsible defaultOpen className="border-b">
      <CollapsibleTrigger
        title={description && plainText(description)}
        render={<Button variant="ghost" className="group/trigger h-9 w-full justify-start rounded-none px-4 font-semibold aria-expanded:bg-transparent aria-expanded:hover:bg-muted" />}
      >
        <ChevronRightIcon data-icon="inline-start" className="text-muted-foreground transition-transform group-aria-expanded/trigger:rotate-90" />
        <span className="truncate">{name}</span>
        <span className="ml-auto text-xs font-normal text-muted-foreground tabular-nums">{count}</span>
      </CollapsibleTrigger>
      <CollapsibleContent className="px-4 pb-3 pl-9.5">{children}</CollapsibleContent>
    </Collapsible>
  );
}

const isStructured = (value: unknown) => typeof value === 'object' && value !== null && (!Array.isArray(value) || value.some(isObject));

function FieldList({ entries, level = 0, isInColumns = false }: { entries: Entry[]; level?: number; isInColumns?: boolean }) {
  return (
    <div className="@container">
      <dl className={isInColumns ? 'gap-x-8 @3xl:columns-2' : undefined}>
        {entries.map(({ name, value, schema, description }) => (
          <div key={name} className={cn('grid min-h-8 break-inside-avoid grid-cols-1 items-baseline gap-x-4 border-b border-border/60 py-1.5 last:border-b-0', isStructured(value) ? 'gap-y-1.5 pb-2.5' : '@xs:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] @lg:grid-cols-[13rem_minmax(0,1fr)]')}>
            <dt title={description && plainText(description)} className="wrap-anywhere text-muted-foreground">
              <FieldName name={name} />
            </dt>
            <dd className={cn('min-w-0 wrap-anywhere', isObject(value) && 'border-l pl-3')}>
              <FullValue value={value} schema={schema} name={name} level={level + 1} />
            </dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

export function FullValue({ value, schema, name = '', level = 0 }: { value: unknown; schema: Schema; name?: string; level?: number }) {
  const t = useText();
  if (Array.isArray(value)) return <ListValue values={value} schema={itemsOf(schema)} level={level} />;
  if (!isObject(value)) return <PlainValue value={value} schema={schema} name={name} />;
  const entries = entriesOf(value, schema);
  if (entries.length === 0) return <Nothing />;
  const empty = entries.filter((entry) => isEmptyValue(entry.value));
  const fields = (
    <>
      {empty.length < entries.length && <FieldList entries={entries.filter((entry) => !empty.includes(entry))} level={level} />}
      {empty.length > 0 && (
        <Closed label={t.emptyFields(empty.length)}>
          <EmptyNames entries={empty} />
        </Closed>
      )}
    </>
  );
  return level > MOST_OPEN_LEVELS ? <Closed label={t.fieldCount(entries.length)}>{fields}</Closed> : fields;
}

function Closed({ label, children }: { label: string; children: ReactNode }) {
  return (
    <Collapsible>
      <CollapsibleTrigger render={<Button variant="ghost" size="sm" className="group/trigger -ml-2.5 text-muted-foreground aria-expanded:bg-transparent" />}>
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
      <Button variant="link" className="follow px-0 text-foreground" onClick={() => setShowsAll(true)}>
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
  const rows = values.map((value) => (isObject(value) ? leavesOf(value, schema) : undefined));
  const columns = new Map(rows.flatMap((row) => [...(row ?? [])]));
  if (rows.includes(undefined) || columns.size > MOST_TABLE_COLUMNS) {
    return (
      <ol className="flex flex-col gap-2">
        {values.map((value, index) => (
          <li key={index} className="flex flex-col gap-0.5 border-t pt-2 first:border-t-0 first:pt-0">
            {level > 1 ? (
              <Closed label={t.item(index + 1)}>
                <FullValue value={value} schema={schema} level={level + 1} />
              </Closed>
            ) : (
              <>
                <span className="text-xs font-semibold">{t.item(index + 1)}</span>
                <FullValue value={value} schema={schema} level={level + 1} />
              </>
            )}
          </li>
        ))}
      </ol>
    );
  }
  const names = [...columns.keys()];
  const numbers = names.filter((name) => isNumberColumn(columns.get(name)!.schema, lastOf(name)));
  return (
    <div className="w-fit max-w-full border">
      <Table className="w-auto">
        <TableHeader>
          <TableRow>
            {names.map((name) => (
              <TableHead key={name} className={`h-7 border-r bg-muted text-xs last:border-r-0 text-muted-foreground ${numbers.includes(name) ? 'text-right' : ''}`}>
                {name}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((row, index) => (
            <TableRow key={index}>
              {names.map((name) => (
                <TableCell key={name} className={`max-w-80 border-r py-1.5 wrap-break-word whitespace-normal last:border-r-0 ${numbers.includes(name) ? 'text-right' : ''}`}>
                  <ValueInCell value={row!.get(name)?.value} schema={columns.get(name)!.schema} name={name} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const MOST_TABLE_COLUMNS = 10;

type Leaf = Pick<Entry, 'value' | 'schema'>;

function leavesOf(value: Raw, schema: Schema, path = ''): Map<string, Leaf> | undefined {
  const leaves = new Map<string, Leaf>();
  for (const { name, value: inner, schema: declared } of entriesOf(value, schema)) {
    if (Array.isArray(inner) && inner.some((item) => typeof item === 'object' && item !== null)) return undefined;
    if (!isObject(inner)) {
      leaves.set(path + name, { value: inner, schema: declared });
      continue;
    }
    const deeper = leavesOf(inner, declared, `${path}${name}.`);
    if (!deeper) return undefined;
    for (const [place, leaf] of deeper) leaves.set(place, leaf);
  }
  return leaves;
}

function PlainValue({ value, schema, name = '', isQuiet = false }: { value: unknown; schema: Schema; name?: string; isQuiet?: boolean }) {
  const link = isQuiet ? QUIET_LINK : 'follow';
  const t = useText();
  if (isEmpty(value)) return <Nothing />;
  const text = String(value);
  switch (kindOf(value, schema, name)) {
    case 'switch':
      return (
        <Marked mark={<SwitchMark isOn={value === true} />}>{value ? t.yes : t.no}</Marked>
      );
    case 'state':
      return <Marked mark={<StateMark place={stateMarkOf(text, schema)} />}>{text}</Marked>;
    case 'time':
      return <Time value={timeOf(value)} raw={text} />;
    case 'number':
    case 'date':
      return <span className="tabular-nums">{text}</span>;
    case 'identifier':
      return <span className="font-mono text-[12px]">{text}</span>;
    case 'link':
      return (
        <a href={text} target="_blank" rel="noreferrer noopener" className={link}>
          {text}
        </a>
      );
    case 'email':
      return (
        <a href={`mailto:${text}`} className={link}>
          {text}
        </a>
      );
    default:
      return <span className="whitespace-pre-wrap">{text}</span>;
  }
}

const QUIET_LINK = 'underline decoration-input decoration-1 underline-offset-3 hover:follow';

function Marked({ mark, children }: { mark: ReactNode; children: ReactNode }) {
  return (
    <span className="inline-flex max-w-full items-center gap-1.5 align-bottom font-medium">
      {mark}
      <span className="truncate">{children}</span>
    </span>
  );
}

const pad = (part: number) => String(part).padStart(2, '0');

function Time({ value, raw }: { value: Date; raw: string }) {
  return (
    <time dateTime={value.toISOString()} title={raw} className="whitespace-nowrap tabular-nums">
      {value.getFullYear()}-{pad(value.getMonth() + 1)}-{pad(value.getDate())}{' '}
      <span className="text-muted-foreground">
        {pad(value.getHours())}:{pad(value.getMinutes())}
      </span>
    </time>
  );
}

function Nothing() {
  const t = useText();
  return (
    <span className="text-muted-foreground">
      <span aria-hidden="true">–</span>
      <span className="sr-only">{t.empty}</span>
    </span>
  );
}

function entriesOf(value: Raw, schema: Schema): Entry[] {
  const properties = propertiesOf(schema);
  const names = [...Object.keys(properties).filter((name) => name in value), ...Object.keys(value).filter((name) => !(name in properties))];
  return names.map((name) => ({ name, value: value[name], schema: properties[name] ?? {}, description: properties[name]?.description }));
}
