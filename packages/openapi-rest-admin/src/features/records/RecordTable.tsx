import { ArrowDownIcon, ArrowUpIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { recordPageOf, type Resource, type SortChoice, useApi, valueAt } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/shared/ui/table';
import { identifierText } from './abilities';
import { columnsOf } from './fields';
import { ValueInCell } from './FieldValue';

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

const WIDTHS = ['', '', '', 'hidden @2xl/list:table-cell', 'hidden @2xl/list:table-cell', 'hidden @4xl/list:table-cell'];
const widthOf = (index: number) => WIDTHS[index] ?? 'hidden @6xl/list:table-cell';

export function RecordTable({ resource, page, records, label, sorts = [], sort = '', onSort, onView, rowMenu }: RecordTableProps) {
  const t = useText();
  const { pageOf } = useApi();
  const columns = columnsOf(resource, records);
  return (
    <div className="@container/list overflow-hidden rounded-lg border">
      <Table aria-label={label}>
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map(({ name }, index) => (
              <SortableHead key={name} name={name} className={widthOf(index)} choices={sorts.filter((choice) => choice.field === name)} sort={sort} onSort={onSort} />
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
            return (
              <TableRow key={id ?? index}>
                {columns.map((column, place) => {
                  const value = <ValueInCell value={valueAt(record, column.at)} schema={column.schema} />;
                  return (
                    <TableCell key={column.name} className={`max-w-32 truncate @sm/list:max-w-72 **:whitespace-nowrap ${widthOf(place)}`}>
                      {place > 0 ? value : to ? (
                        <Link to={to} className="font-medium text-primary underline-offset-4 hover:underline">
                          {value}
                        </Link>
                      ) : onView ? (
                        <Button variant="link" className="h-auto max-w-full p-0" onClick={() => onView(index)}>
                          <span className="truncate">{value}</span>
                        </Button>
                      ) : (
                        value
                      )}
                    </TableCell>
                  );
                })}
                {rowMenu && <TableCell className="sticky right-0 bg-background py-1 text-right">{rowMenu(record, name)}</TableCell>}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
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
      <Button variant="ghost" size="sm" className="-ml-2.5 text-sm" onClick={() => onSort(choices[place + 1]?.key ?? '')}>
        {name}
        {current?.direction === 'ascending' && <ArrowUpIcon data-icon="inline-end" />}
        {current?.direction === 'descending' && <ArrowDownIcon data-icon="inline-end" />}
      </Button>
    </TableHead>
  );
}
