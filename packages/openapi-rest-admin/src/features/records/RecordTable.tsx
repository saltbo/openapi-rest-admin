import { cn } from 'cn';
import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { recordPageOf, type Resource, type SortChoice, useApi, valueAt } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { FieldName } from '~/shared/ui/field-name';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/shared/ui/table';
import { identifierText } from './abilities';
import { type Column, rowOf } from './fields';
import { ValueInCell } from './FieldValue';
import { isEmpty, kindOf } from './kinds';

type Raw = Record<string, unknown>;

interface RecordTableProps {
  resource: Resource;
  page: string;
  records: Raw[];
  label: string;
  sorts?: SortChoice[];
  sort?: string;
  onSort?: (key: string) => void;
  onView?: (index: number) => void;
  rowMenu?: (record: Raw, name: string) => ReactNode;
}

const WIDTHS = ['', 'hidden @md/list:table-cell', 'hidden @2xl/list:table-cell', 'hidden @4xl/list:table-cell', 'hidden @5xl/list:table-cell'];
const widthOf = (index: number) => WIDTHS[index] ?? 'hidden @6xl/list:table-cell';
const HEAD = 'h-8 text-xs font-medium text-muted-foreground first:pl-4 last:pr-4';
const isNumber = ({ name, schema }: Column) => ['number', 'integer'].includes(String(schema.type)) && kindOf(name, schema, 1) === 'number';

export function RecordTable({ resource, page, records, label, sorts = [], sort = '', onSort, onView, rowMenu }: RecordTableProps) {
  const t = useText();
  const { pageOf } = useApi();
  const { lead, beneath, others } = rowOf(resource, records);
  const leaves = [lead, ...others].map(({ name }) => name.split('.').at(-1)!);
  const nameOf = ({ name }: Column) => {
    const leaf = name.split('.').at(-1)!;
    return leaves.filter((other) => other === leaf).length > 1 ? name : leaf;
  };
  return (
    <div className="@container/list overflow-hidden rounded-2xl bg-background shadow-sheet">
      <Table aria-label={label}>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {[lead, ...others].map((column, place) => (
              <SortableHead
                key={column.name}
                name={nameOf(column)}
                path={column.name}
                className={cn(HEAD, place > 0 && widthOf(place - 1), isNumber(column) && place > 0 && 'text-right')}
                choices={sorts.filter((choice) => choice.field === column.name)}
                sort={sort}
                onSort={onSort}
              />
            ))}
            {rowMenu && (
              <TableHead className="sticky right-0 w-10 bg-background">
                <span className="sr-only">{t.actions}</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody>
          {records.map((record, index) => {
            const id = identifierText(resource, record);
            const name = id ?? t.item(index + 1);
            const to = id !== undefined && resource.recordAddress ? pageOf(recordPageOf(resource, page, id)) : null;
            const lines = <Lead record={record} lead={lead} beneath={beneath} />;
            return (
              <TableRow key={id ?? index} className="group/row hover:bg-muted">
                <TableCell className="h-[52px] max-w-48 py-1 pl-4 @sm/list:max-w-80">
                  {to ? (
                    <Link to={to} className="group/lead block w-fit max-w-full rounded-sm outline-none focus-visible:ring-3 focus-visible:ring-ring">
                      {lines}
                    </Link>
                  ) : onView ? (
                    <button type="button" className="group/lead block w-fit max-w-full rounded-sm text-left outline-none focus-visible:ring-3 focus-visible:ring-ring" onClick={() => onView(index)}>
                      {lines}
                    </button>
                  ) : (
                    lines
                  )}
                </TableCell>
                {others.map((column, place) => (
                  <TableCell key={column.name} className={cn('max-w-40 truncate py-1 @4xl/list:max-w-64 **:whitespace-nowrap', widthOf(place), isNumber(column) && 'text-right')}>
                    <ValueInCell name={column.name} value={valueAt(record, column.at)} schema={column.schema} />
                  </TableCell>
                ))}
                {rowMenu && <TableCell className="sticky right-0 bg-background py-1 pr-3 text-right group-hover/row:bg-muted">{rowMenu(record, name)}</TableCell>}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

function Lead({ record, lead, beneath }: { record: Raw; lead: Column; beneath?: Column }) {
  const value = valueAt(record, lead.at);
  const identifier = beneath && valueAt(record, beneath.at);
  const isUnnamed = beneath !== undefined && isEmpty(value);
  const shown = isUnnamed ? identifier : value;
  const second = beneath && !isUnnamed && String(identifier) !== String(value) ? identifier : undefined;
  return (
    <>
      <span className="block truncate font-medium text-primary underline-offset-4 group-hover/lead:underline [&_*]:font-sans [&_*]:text-sm">
        {typeof shown === 'object' || isEmpty(shown) ? <ValueInCell name="" value={shown} schema={lead.schema} /> : <span>{String(shown)}</span>}
      </span>
      {second !== undefined && (
        <span title={`${beneath!.name}: ${String(second)}`} className="block truncate font-mono text-xs font-normal text-muted-foreground">
          {String(second)}
        </span>
      )}
    </>
  );
}

interface SortableHeadProps {
  name: string;
  path: string;
  className: string;
  choices: SortChoice[];
  sort: string;
  onSort?: (key: string) => void;
}

function SortableHead({ name, path, className, choices, sort, onSort }: SortableHeadProps) {
  const label = <FieldName name={name} hint={path === name ? undefined : path} />;
  if (choices.length === 0 || !onSort) return <TableHead className={className}>{label}</TableHead>;
  const place = choices.findIndex((choice) => choice.key === sort);
  const current = choices[place];
  return (
    <TableHead className={className} aria-sort={current?.direction ?? 'none'}>
      <Button variant="ghost" size="sm" className="-mx-2.5 text-xs" onClick={() => onSort(choices[place + 1]?.key ?? '')}>
        {label}
        {current?.direction === 'ascending' ? <ArrowUpIcon data-icon="inline-end" /> : current?.direction === 'descending' ? <ArrowDownIcon data-icon="inline-end" /> : null}
      </Button>
    </TableHead>
  );
}
