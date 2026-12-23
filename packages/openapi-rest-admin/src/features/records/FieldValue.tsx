import { cn } from 'cn';
import { CheckIcon, ChevronRightIcon, MinusIcon } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import type { Schema } from '~/shared/api';
import { spread } from '~/shared/lib/identity';
import { useLanguage, useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/shared/ui/collapsible';
import { FieldName, useApiNames, useNameOf } from '~/shared/ui/field-name';
import { plainText } from '~/shared/ui/markdown';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/shared/ui/table';
import { namedIn } from './fields';
import { type Kind, kindOf, UNIX_TIMES } from './kinds';

type Raw = Record<string, unknown>;

const MOST_OPEN_FIELDS = 4;
const MOST_OPEN_LINKS = 4;
const LEAST_LINKS_APART = 3;
const MOST_TOLD = 2;
const MOST_ITEMS = 20;
const DOTS = [195, 225, 255, 285, 315, 345];

const isObject = (value: unknown): value is Raw => typeof value === 'object' && value !== null && !Array.isArray(value);
const holdsObjects = (value: unknown) => isObject(value) || (Array.isArray(value) && value.some((item) => typeof item === 'object' && item !== null));

const itemsOf = (schema: Schema): Schema => (schema.type === 'array' ? ((schema.items ?? {}) as Schema) : {});
export const propertiesOf = (schema: Schema) => (schema.properties ?? {}) as Record<string, Schema>;

export function ValueInCell({ name, value, schema }: { name: string; value: unknown; schema: Schema }) {
  const t = useText();
  if (Array.isArray(value)) {
    if (value.length === 0) return <Nothing />;
    return value.some((item) => typeof item === 'object') ? t.items(value.length) : value.join(', ');
  }
  if (isObject(value)) return <span className="font-mono text-xs text-muted-foreground">{JSON.stringify(value)}</span>;
  return <PlainValue name={name} value={value} schema={schema} isInCell />;
}

export interface Entry {
  name: string;
  value: unknown;
  schema: Schema;
  description?: string;
  isAsGiven?: boolean;
}

const isWide = ({ name, value, schema }: Entry) => holdsObjects(value) || kindOf(name, schema, value) === 'long';

export function FieldList({ entries, level = 0 }: { entries: Entry[]; level?: number }) {
  return (
    <dl className="grid grid-cols-1 gap-x-8 gap-y-4 @xl:grid-cols-2">
      {entries.map((entry) => {
        const { name, value, schema, description, isAsGiven } = entry;
        return (
          <div key={name} className={cn('flex min-w-0 flex-col gap-0.5', isWide(entry) && 'col-span-full')}>
            <dt className="text-xs font-medium wrap-anywhere text-muted-foreground">
              <FieldName name={name} hint={description && plainText(description)} isAsGiven={isAsGiven} />
            </dt>
            <dd className="min-w-0 wrap-anywhere">
              <FullValue name={name} value={value} schema={schema} level={level + 1} />
            </dd>
          </div>
        );
      })}
    </dl>
  );
}

export function FullValue({ name = '', value, schema, level = 0, itemLabel }: { name?: string; value: unknown; schema: Schema; level?: number; itemLabel?: string }) {
  const t = useText();
  const nameField = useNameOf();
  if (Array.isArray(value)) return <ListValue name={name} values={value} schema={itemsOf(schema)} level={level} />;
  if (!isObject(value)) return <PlainValue name={name} value={value} schema={schema} />;
  const entries = entriesOf(value, schema);
  if (entries.length === 0) return <Nothing />;
  const fields = (
    <div className="@container mt-1 rounded-xl bg-ground p-3.5">
      <InnerFields value={value} schema={schema} level={level} />
    </div>
  );
  if (level > 1 && !isSmall(entries)) {
    const told = namedIn(Object.keys(value), value) ?? (briefOf(entries, nameField) || t.fieldCount(entries.length));
    return (
      <Closed
        label={
          <span className="flex min-w-0 gap-2">
            {itemLabel && <span className="font-normal">{itemLabel}</span>}
            <span className="truncate text-foreground">{told}</span>
          </span>
        }
      >
        {fields}
      </Closed>
    );
  }
  if (!itemLabel) return fields;
  return (
    <>
      <span className="text-xs text-muted-foreground">{itemLabel}</span>
      {fields}
    </>
  );
}

const isSmall = (entries: Entry[]) => entries.length <= MOST_OPEN_FIELDS && !entries.some(({ value }) => holdsObjects(value));

const briefOf = (entries: Entry[], nameField: (name: string) => string) =>
  entries
    .filter(({ name, schema, value }) => ['state', 'text', 'number'].includes(kindOf(name, schema, value)) && isBrief(value))
    .slice(0, MOST_TOLD)
    .map(({ name, value, isAsGiven }) => `${isAsGiven ? name : nameField(name)}: ${String(value)}`)
    .join(', ');

export function InnerFields({ value, schema, level = 1 }: { value: Raw; schema: Schema; level?: number }) {
  const t = useText();
  const entries = entriesOf(value, schema);
  const ofKind = (kind: Kind) => entries.filter((entry) => kindOf(entry.name, entry.schema, entry.value) === kind);
  const empty = ofKind('empty');
  const addresses = ofKind('address');
  const links = addresses.length >= LEAST_LINKS_APART && addresses.length < entries.length - empty.length ? addresses : [];
  const told = entries.filter((entry) => !empty.includes(entry) && !links.includes(entry));
  return (
    <div className="flex flex-col gap-2">
      {told.length > 0 && <FieldList entries={told} level={level} />}
      {links.length > 0 && <LinkFields entries={links} />}
      {empty.length > 0 && (
        <Closed label={t.emptyCount(empty.length)}>
          <FieldList entries={empty} />
        </Closed>
      )}
    </div>
  );
}

export function LinkFields({ entries }: { entries: Entry[] }) {
  const t = useText();
  if (entries.length <= MOST_OPEN_LINKS) return <FieldList entries={entries} />;
  return (
    <Closed label={t.showLinks(entries.length)}>
      <FieldList entries={entries} />
    </Closed>
  );
}

export function Closed({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <Collapsible>
      <CollapsibleTrigger render={<Button variant="ghost" className="group/trigger -ml-2 max-w-full text-muted-foreground" />}>
        <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
        {label}
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-2">{children}</CollapsibleContent>
    </Collapsible>
  );
}

interface ListProps {
  name: string;
  values: unknown[];
  schema: Schema;
  level: number;
}

function ListValue({ name, values: all, schema, level }: ListProps) {
  const t = useText();
  const [showsAll, setShowsAll] = useState(false);
  if (all.length === 0) return <Nothing />;
  if (showsAll || all.length <= MOST_ITEMS) return <Items name={name} values={all} schema={schema} level={level} />;
  return (
    <div className="flex flex-col items-start gap-1">
      <Items name={name} values={all.slice(0, MOST_ITEMS)} schema={schema} level={level} />
      <Button variant="link" className="px-0" onClick={() => setShowsAll(true)}>
        {t.showAll(all.length)}
      </Button>
    </div>
  );
}

const isBrief = (value: unknown) => String(value).length <= 40;

function Items({ name: list, values, schema, level }: ListProps) {
  const t = useText();
  if (values.every((value) => typeof value !== 'object' || value === null)) {
    const areBrief = values.every(isBrief);
    return (
      <ul className={areBrief ? 'flex flex-wrap gap-1.5 pt-0.5' : 'flex flex-col gap-1'}>
        {values.map((value, index) => (
          <li key={index} className={areBrief ? 'rounded-md bg-secondary px-2 text-secondary-foreground' : undefined}>
            <PlainValue name={list} value={value} schema={areBrief ? { ...schema, enum: undefined } : schema} />
          </li>
        ))}
      </ul>
    );
  }
  const names = [...new Set(values.flatMap((value) => (isObject(value) ? Object.keys(value) : [])))];
  const isFlat = names.length <= 6 && values.every((value) => isObject(value) && Object.values(value).every((inner) => typeof inner !== 'object' || inner === null));
  if (!isFlat) {
    return (
      <ol className="flex flex-col gap-1">
        {values.map((value, index) => (
          <li key={index} className="flex flex-col">
            <FullValue value={value} schema={schema} level={values.length > 1 ? level + 1 : level} itemLabel={t.item(index + 1)} />
          </li>
        ))}
      </ol>
    );
  }
  return (
    <div className="mt-1 w-full rounded-xl bg-ground px-1.5">
      <Table>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {names.map((name) => (
              <TableHead key={name} className="h-9 text-xs text-muted-foreground">
                <FieldName name={name} />
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {values.map((value, index) => (
            <TableRow key={index} className="hover:bg-transparent">
              {names.map((name) => (
                <TableCell key={name}>
                  <PlainValue name={name} value={(value as Raw)[name]} schema={propertiesOf(schema)[name] ?? {}} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </div>
  );
}

const LINKED = 'text-primary underline underline-offset-4';

export function PlainValue({ name, value, schema, isInCell = false }: { name: string; value: unknown; schema: Schema; isInCell?: boolean }) {
  const text = String(value);
  switch (kindOf(name, schema, value)) {
    case 'empty':
      return <Nothing />;
    case 'switch':
      return <Switch isOn={value === true} />;
    case 'state':
      return <State value={text} />;
    case 'time':
      return <Time value={value as string | number} schema={schema} />;
    case 'number':
      return <span className="tabular-nums">{text}</span>;
    case 'identifier':
      return <span className={/^\d+$/.test(text) ? 'tabular-nums' : 'font-mono text-xs'}>{text}</span>;
    case 'address':
      return (
        <a href={text} target="_blank" rel="noreferrer noopener" title={isInCell ? text : undefined} className={LINKED}>
          {isInCell ? text.replace(/^https?:\/\//i, '') : text}
        </a>
      );
    case 'mail':
      return (
        <a href={`mailto:${text}`} className={LINKED}>
          {text}
        </a>
      );
    case 'long':
      return <span className={isInCell ? undefined : 'block max-w-[68ch] whitespace-pre-wrap'}>{text}</span>;
    default:
      return <span className={isInCell ? undefined : 'whitespace-pre-wrap'}>{text}</span>;
  }
}

const WORDS = /^[a-z]+(_[a-z]+)+$/;

function State({ value }: { value: string }) {
  const showsApiNames = useApiNames();
  const shown = !showsApiNames && WORDS.test(value) ? value.replaceAll('_', ' ') : value;
  return (
    <span title={shown === value ? undefined : value} className="inline-flex max-w-full items-center gap-2 rounded-full bg-secondary py-0.5 pr-2.5 pl-2 text-xs font-medium text-secondary-foreground">
      <span aria-hidden="true" className="size-2 shrink-0 rounded-full" style={{ background: `oklch(var(--dot-lightness) 0.14 ${DOTS[spread(value) % DOTS.length]})` }} />
      <span className="truncate">{shown}</span>
    </span>
  );
}

function Switch({ isOn }: { isOn: boolean }) {
  const t = useText();
  const Icon = isOn ? CheckIcon : MinusIcon;
  return (
    <span className={cn('inline-flex items-center gap-1.5', !isOn && 'text-muted-foreground')}>
      <Icon aria-hidden="true" className="size-4 shrink-0" />
      <span>{isOn ? t.yes : t.no}</span>
    </span>
  );
}

function Time({ value, schema }: { value: string | number; schema: Schema }) {
  const language = useLanguage();
  const time = new Date(UNIX_TIMES.includes(schema.format ?? '') ? Number(value) * 1000 : value);
  if (Number.isNaN(time.getTime())) return String(value);
  const isDay = schema.format === 'date';
  return (
    <time dateTime={time.toISOString()} title={String(value)} className="whitespace-nowrap tabular-nums">
      {time.toLocaleDateString(language, { dateStyle: 'medium', ...(isDay && { timeZone: 'UTC' }) })}
      {!isDay && <span className="text-muted-foreground"> {time.toLocaleTimeString(language, { timeStyle: 'short' })}</span>}
    </time>
  );
}

export function Nothing() {
  const t = useText();
  return (
    <span className="text-muted-foreground">
      <span aria-hidden="true">—</span>
      <span className="sr-only">{t.empty}</span>
    </span>
  );
}

export function entriesOf(value: Raw, schema: Schema): Entry[] {
  const properties = propertiesOf(schema);
  const names = [...Object.keys(properties).filter((name) => name in value), ...Object.keys(value).filter((name) => !(name in properties))];
  return names.map((name) => ({
    name,
    value: value[name],
    schema: properties[name] ?? {},
    description: properties[name]?.description,
    isAsGiven: !(name in properties) && Boolean(schema.additionalProperties),
  }));
}
