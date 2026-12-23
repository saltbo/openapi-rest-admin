import { ChevronRightIcon } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import type { Schema } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/shared/ui/collapsible';
import { plainText } from '~/shared/ui/markdown';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/shared/ui/table';
import { namingValue } from './fields';
import { Nothing, PlainValue } from './PlainValue';
import { isEmpty, isObject, isPlain, isQuantity, kindOf, leavesOf, namesState, PART_OF_ADDRESS } from './valueKind';

type Raw = Record<string, unknown>;

export interface Entry {
  name: string;
  value: unknown;
  schema: Schema;
  description?: string;
}

const MOST_ITEMS = 20;
const MOST_COLUMNS = 6;
const MOST_OPEN_LEAVES = 12;
const MOST_OPEN_LEVELS = 2;
const NAMED_IN_SUMMARY = 3;

const itemsOf = (schema: Schema): Schema => (schema.type === 'array' ? ((schema.items ?? {}) as Schema) : {});
export const propertiesOf = (schema: Schema) => (schema.properties ?? {}) as Record<string, Schema>;

export function ValueInCell({ name, value, schema }: { name: string; value: unknown; schema: Schema }) {
  const t = useText();
  if (Array.isArray(value)) {
    if (value.length === 0) return <Nothing />;
    return <span className="text-muted-foreground">{value.some((item) => typeof item === 'object') ? t.items(value.length) : value.join(', ')}</span>;
  }
  if (isObject(value)) return <span className="font-mono text-xs text-muted-foreground">{JSON.stringify(value)}</span>;
  const shown = <PlainValue name={name} value={value} schema={schema} />;
  return ['time', 'link', 'prose'].includes(kindOf(name, value, schema)) ? <span className="text-muted-foreground **:text-inherit">{shown}</span> : shown;
}

export function FactList({ entries, isSpread = false }: { entries: Entry[]; isSpread?: boolean }) {
  return (
    <dl className={isSpread ? 'grid grid-cols-1 gap-x-10 @2xl/page:grid-cols-2' : 'flex flex-col'}>
      {entries.map((entry) => (
        <Fact key={entry.name} {...entry} />
      ))}
    </dl>
  );
}

function Fact({ name, value, schema, description }: Entry) {
  return (
    <div className="grid grid-cols-[minmax(0,5fr)_minmax(0,7fr)] gap-x-3 py-1">
      <dt title={description && plainText(description)} className="text-xs/5 wrap-anywhere text-muted-foreground">
        {name}
      </dt>
      <dd className="min-w-0 wrap-anywhere">
        <FullValue name={name} value={value} schema={schema} />
      </dd>
    </div>
  );
}

export function Structures({ entries, level = 0 }: { entries: Entry[]; level?: number }) {
  return (
    <div className="flex flex-col divide-y">
      {entries.map((entry) => (
        <Structure key={entry.name} {...entry} level={level} />
      ))}
    </div>
  );
}

function Structure({ name, value, schema, description, level }: Entry & { level: number }) {
  const t = useText();
  const count = Array.isArray(value) ? t.items(value.length) : t.fieldCount(Object.keys(value as Raw).length);
  const summary = summaryOf(value);
  return (
    <Collapsible defaultOpen={level < MOST_OPEN_LEVELS && leavesOf(value) <= MOST_OPEN_LEAVES}>
      <CollapsibleTrigger
        title={description && plainText(description)}
        className="group/trigger flex w-full min-w-0 items-center gap-2 rounded-md py-2 text-left outline-none hover:text-primary focus-visible:ring-3 focus-visible:ring-ring"
      >
        <ChevronRightIcon aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground transition-transform group-aria-expanded/trigger:rotate-90" />
        <span className="shrink-0 font-medium">{name}</span>
        {summary && <span className="min-w-0 truncate text-muted-foreground group-aria-expanded/trigger:hidden">{summary}</span>}
        <span className="ml-auto shrink-0 text-xs text-muted-foreground tabular-nums">{count}</span>
      </CollapsibleTrigger>
      <CollapsibleContent className="pb-3 pl-5.5">
        <FullValue name={name} value={value} schema={schema} level={level + 1} />
      </CollapsibleContent>
    </Collapsible>
  );
}

function summaryOf(value: unknown): string {
  if (Array.isArray(value)) {
    const names = value.flatMap((item) => (isObject(item) ? (namingValue(item) ?? []) : isPlain(item) ? String(item) : []));
    return names.length > NAMED_IN_SUMMARY ? `${names.slice(0, NAMED_IN_SUMMARY).join(', ')}, …` : names.join(', ');
  }
  return namingValue(value as Raw) ?? Object.keys(value as Raw).join(', ');
}

export function FullValue({ name = '', value, schema, level = 0 }: { name?: string; value: unknown; schema: Schema; level?: number }) {
  if (isEmpty(value)) return <Nothing />;
  if (Array.isArray(value)) return <ListValue name={name} values={value} schema={itemsOf(schema)} level={level} />;
  if (!isObject(value)) return <PlainValue name={name} value={value} schema={schema} />;
  const entries = entriesOf(value, schema).flatMap(liftSingle);
  const isShort = ({ value: inner }: Entry) => isPlain(inner) || isEmpty(inner) || (Array.isArray(inner) && inner.every(isPlain));
  const structures = entries.filter((entry) => !isShort(entry));
  return (
    <div className="flex max-w-2xl flex-col">
      <FactList entries={entries.filter(isShort)} />
      {structures.length > 0 && <Structures entries={structures} level={level} />}
    </div>
  );
}

function liftSingle(entry: Entry): Entry[] {
  if (!isObject(entry.value)) return [entry];
  const inner = entriesOf(entry.value, entry.schema);
  return inner.length === 1 && isPlain(inner[0].value) ? [{ ...inner[0], name: `${entry.name}.${inner[0].name}` }] : [entry];
}

function cellsOf(item: unknown, schema: Schema): Map<string, Entry> | undefined {
  if (!isObject(item)) return undefined;
  const cells = entriesOf(item, schema).flatMap((entry) =>
    isObject(entry.value) ? entriesOf(entry.value, entry.schema).map((inner) => ({ ...inner, name: `${entry.name}.${inner.name}` })) : [entry],
  );
  return cells.every(({ value }) => isPlain(value)) ? new Map(cells.map((cell) => [cell.name, cell])) : undefined;
}

function ListValue({ name, values: all, schema, level }: { name: string; values: unknown[]; schema: Schema; level: number }) {
  const t = useText();
  const [showsAll, setShowsAll] = useState(false);
  const isCut = !showsAll && all.length > MOST_ITEMS;
  return (
    <div className="flex flex-col items-start gap-1">
      <Items name={name} values={isCut ? all.slice(0, MOST_ITEMS) : all} schema={schema} level={level} />
      {isCut && (
        <Button variant="link" className="px-0" onClick={() => setShowsAll(true)}>
          {t.showAll(all.length)}
        </Button>
      )}
    </div>
  );
}

function Items({ name, values, schema, level }: { name: string; values: unknown[]; schema: Schema; level: number }) {
  const t = useText();
  if (values.every(isPlain)) {
    return (
      <ul className="flex flex-wrap gap-1">
        {values.map((value, index) => (
          <li key={index} className="rounded-sm bg-secondary px-1.5">
            <PlainValue name={name} value={value} schema={schema} />
          </li>
        ))}
      </ul>
    );
  }
  const rows = values.map((value) => cellsOf(value, schema));
  const names = [...new Set(rows.flatMap((cells) => [...(cells?.keys() ?? [])]))];
  if (names.length > MOST_COLUMNS || rows.includes(undefined)) {
    return (
      <div className="w-full">
        <Structures entries={values.map((value, index) => ({ name: t.item(index + 1), value: isPlain(value) ? [value] : value, schema }))} level={level} />
      </div>
    );
  }
  const schemaOf = (column: string) => rows.find((cells) => cells?.has(column))?.get(column)?.schema ?? {};
  const sideOf = (column: string) => (isQuantity(column, schemaOf(column)) ? 'text-right' : undefined);
  return (
    <InsetTable>
      <Table>
        <TableHeader>
          <TableRow className="border-0 bg-muted hover:bg-muted">
            {names.map((column) => (
              <TableHead key={column} className={`h-7 text-xs text-muted-foreground ${sideOf(column) ?? ''}`}>
                {column}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        <TableBody>
          {rows.map((cells, index) => (
            <TableRow key={index}>
              {names.map((column) => (
                <TableCell key={column} className={`py-1.5 ${sideOf(column) ?? ''}`}>
                  <PlainValue name={column} value={cells?.get(column)?.value} schema={schemaOf(column)} />
                </TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </InsetTable>
  );
}

export function InsetTable({ children }: { children: ReactNode }) {
  return <div className="w-full overflow-hidden rounded-lg shadow-[inset_0_0_0_1px_var(--border)]">{children}</div>;
}

export function entriesOf(value: Raw, schema: Schema): Entry[] {
  const properties = propertiesOf(schema);
  const names = [...Object.keys(properties).filter((name) => name in value), ...Object.keys(value).filter((name) => !(name in properties))];
  const isAddress = 'city' in value || 'postal_code' in value || 'postalCode' in value;
  const schemaOf = (name: string): Schema => (isAddress && namesState(name) ? { ...properties[name], format: PART_OF_ADDRESS } : (properties[name] ?? {}));
  return names.map((name) => ({ name, value: value[name], schema: schemaOf(name), description: properties[name]?.description }));
}
