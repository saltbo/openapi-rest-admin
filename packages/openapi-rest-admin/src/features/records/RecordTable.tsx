import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { recordPageOf, type Resource, type SortChoice, useApi, valueAt } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/shared/ui/table';
import { identifierText } from './abilities';
import { type Column, columnsOf, namesRecord } from './fields';
import { InsetTable, ValueInCell } from './FieldValue';
import { isQuantity, namesState } from './valueKind';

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
  isInset?: boolean;
}

const IDENTIFIER = 'rounded-sm font-mono text-xs font-normal text-foreground underline decoration-input/60 underline-offset-3 outline-none hover:text-primary hover:decoration-primary focus-visible:ring-3 focus-visible:ring-ring';

const WIDTHS = ['', '', '', 'hidden @2xl/list:table-cell', 'hidden @2xl/list:table-cell', 'hidden @4xl/list:table-cell'];
const widthOf = (rank: number) => WIDTHS[rank] ?? 'hidden @6xl/list:table-cell';

function ranksOf(columns: Column[]): Map<string, number> {
  const weightOf = ({ name }: Column, place: number) => (place === 0 ? 0 : namesRecord(name) ? 1 : namesState(name) ? 2 : 3);
  const ranked = columns.map((column, place) => ({ name: column.name, weight: weightOf(column, place) })).sort((a, b) => a.weight - b.weight);
  return new Map(ranked.map(({ name }, rank) => [name, rank]));
}

export function RecordTable({ resource, page, records, label, sorts = [], sort = '', onSort, onView, rowMenu, isInset = false }: RecordTableProps) {
  const t = useText();
  const { pageOf } = useApi();
  const columns = columnsOf(resource, records);
  const ranks = ranksOf(columns);
  const edge = isInset ? 'first:pl-3 last:pr-3' : 'first:pl-4 last:pr-4 @4xl/admin:first:pl-5 @4xl/admin:last:pr-5';
  const sideOf = (column: Column, place: number) => (place > 0 && isQuantity(column.name, column.schema) ? 'text-right' : '');
  const table = (
    <div className="@container/list">
      <Table aria-label={label}>
        <TableHeader>
          <TableRow className="bg-muted hover:bg-muted">
            {columns.map((column, index) => (
              <SortableHead key={column.name} name={column.name} className={`h-8 text-xs text-muted-foreground ${edge} ${sideOf(column, index)} ${widthOf(ranks.get(column.name)!)}`} choices={sorts.filter((choice) => choice.field === column.name)} sort={sort} onSort={onSort} />
            ))}
            {rowMenu && (
              <TableHead className="sticky right-0 h-8 w-10 bg-muted">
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
            return (
              <TableRow key={id ?? index} className="group/row hover:bg-muted">
                {columns.map((column, place) => {
                  const value = <ValueInCell name={column.name} value={valueAt(record, column.at)} schema={column.schema} />;
                  return (
                    <TableCell key={column.name} className={`max-w-40 truncate @lg/list:max-w-72 **:whitespace-nowrap ${edge} ${namesRecord(column.name) ? 'font-medium' : ''} ${sideOf(column, place)} ${widthOf(ranks.get(column.name)!)}`}>
                      {place > 0 ? value : to ? (
                        <Link to={to} className={IDENTIFIER}>
                          {value}
                        </Link>
                      ) : onView ? (
                        <Button variant="link" className={`h-auto max-w-full justify-start p-0 ${IDENTIFIER}`} onClick={() => onView(index)}>
                          <span className="truncate">{value}</span>
                        </Button>
                      ) : (
                        value
                      )}
                    </TableCell>
                  );
                })}
                {rowMenu && <TableCell className="sticky right-0 bg-background py-1 pr-2 text-right group-hover/row:bg-muted @4xl/admin:pr-4">{rowMenu(record, name)}</TableCell>}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
  return isInset ? <InsetTable>{table}</InsetTable> : <div className="border-y">{table}</div>;
}

interface SortableHeadProps {
  name: string;
  className: string;
  choices: SortChoice[];
  sort: string;
  onSort?: (key: string) => void;
}

function SortableHead({ name, className, choices, sort, onSort }: SortableHeadProps) {
  if (choices.length === 0 || !onSort) return <TableHead className={className}>{name}</TableHead>;
  const place = choices.findIndex((choice) => choice.key === sort);
  const current = choices[place];
  return (
    <TableHead className={className} aria-sort={current?.direction ?? 'none'}>
      <Button variant="ghost" size="sm" className="-mx-2 h-6 px-2 text-xs text-muted-foreground" onClick={() => onSort(choices[place + 1]?.key ?? '')}>
        {name}
        {current?.direction === 'ascending' && <ArrowUpIcon data-icon="inline-end" />}
        {current?.direction === 'descending' && <ArrowDownIcon data-icon="inline-end" />}
      </Button>
    </TableHead>
  );
}
