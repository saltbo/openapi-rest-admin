import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from 'lucide-react';
import { type KeyboardEvent, type MouseEvent, type ReactNode, useEffect, useRef } from 'react';
import { Link, useNavigate } from 'react-router';
import { recordPageOf, type Resource, type SortChoice, useApi, valueAt } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '~/shared/ui/table';
import { identifierText } from './abilities';
import { columnsOf } from './fields';
import { ValueInCell } from './FieldValue';
import { isNumberColumn, lastOf } from './valueKind';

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
  onInspect?: (index: number) => void;
  inspected?: number;
  rowMenu?: (record: Raw, name: string) => ReactNode;
}

const OWN_CONTROL = 'a, button, input, select, textarea, [role=menuitem]';
const LAST_COLUMN = 'w-full';

export function RecordTable({ resource, page, records, label, sorts = [], sort = '', onSort, onView, onInspect, inspected = -1, rowMenu }: RecordTableProps) {
  const t = useText();
  const { pageOf } = useApi();
  const navigate = useNavigate();
  const body = useRef<HTMLTableSectionElement>(null);
  useEffect(() => {
    if (inspected >= 0) body.current?.rows[inspected]?.scrollIntoView?.({ block: 'nearest' });
  }, [inspected]);
  const columns = columnsOf(resource, records);
  const numbers = columns.map(({ schema, name }, place) => place > 0 && isNumberColumn(schema, lastOf(name)));
  return (
    <div className="h-full *:data-[slot=table-container]:h-full *:data-[slot=table-container]:overflow-auto *:data-[slot=table-container]:overscroll-contain">
      <Table aria-label={label} className="border-separate border-spacing-0">
        <TableHeader>
          <TableRow className="hover:bg-transparent">
            {columns.map(({ name }, place) => (
              <SortableHead
                key={name}
                name={name}
                className={`sticky top-0 border-r border-b bg-muted ${place === 0 ? 'left-0 z-20 pl-4' : 'z-10'} ${numbers[place] ? 'text-right' : ''} ${place === columns.length - 1 && !rowMenu ? LAST_COLUMN : ''}`}
                choices={sorts.filter((choice) => choice.field === name)}
                sort={sort}
                onSort={onSort}
              />
            ))}
            {rowMenu && <td aria-hidden="true" className={`sticky top-0 border-b bg-muted p-0 ${LAST_COLUMN}`} />}
            {rowMenu && (
              <TableHead className="sticky top-0 right-0 z-10 h-8 border-b border-l bg-muted">
                <span className="sr-only">{t.actions}</span>
              </TableHead>
            )}
          </TableRow>
        </TableHeader>
        <TableBody ref={body} onKeyDown={walk}>
          {records.map((record, index) => {
            const id = identifierText(resource, record);
            const name = id ?? t.item(index + 1);
            const to = id !== undefined && resource.recordAddress ? pageOf(recordPageOf(resource, page, id)) : null;
            const inspect = onInspect && (to || onView) ? () => onInspect(index) : undefined;
            const openRow = inspect ?? (to ? () => void navigate(to) : onView && (() => onView(index)));
            const isInspected = index === inspected;
            return (
              <TableRow
                key={id ?? index}
                aria-current={isInspected || undefined}
                data-state={isInspected ? 'selected' : undefined}
                className={`group/row scroll-mt-8 bg-background hover:bg-muted has-aria-expanded:bg-muted data-[state=selected]:bg-accent ${openRow ? 'cursor-pointer' : ''}`}
                onClick={(event) => {
                  if (openRow && isOnRow(event)) openRow();
                }}
              >
                {columns.map((column, place) => {
                  const value = <ValueInCell value={valueAt(record, column.at)} schema={column.schema} name={column.name} isIdentifying={place === 0 && resource.identifier.recognized && column.at.join() === resource.identifier.at.join()} />;
                  return (
                    <TableCell
                      key={column.name}
                      className={`h-8 max-w-56 truncate border-r border-b py-0 **:whitespace-nowrap @2xl/main:max-w-80 ${place === 0 ? 'sticky left-0 z-[1] max-w-40 bg-inherit pl-4 @2xl/main:max-w-72' : ''} ${numbers[place] ? 'text-right' : ''}`}
                    >
                      {place > 0 ? value : to ? (
                        <Link
                          to={to}
                          data-opens-row
                          className={OPENING}
                          onClick={(event) => {
                            if (!inspect || !isPlain(event)) return;
                            event.preventDefault();
                            inspect();
                          }}
                        >
                          {value}
                        </Link>
                      ) : onView ? (
                        <button type="button" data-opens-row className={`${OPENING} cursor-pointer text-left`} onClick={inspect ?? (() => onView(index))}>
                          {value}
                        </button>
                      ) : (
                        value
                      )}
                    </TableCell>
                  );
                })}
                {rowMenu && <td aria-hidden="true" className="border-b p-0" />}
                {rowMenu && <TableCell className="sticky right-0 z-[1] h-8 border-b border-l bg-inherit px-2 py-0 text-right">{rowMenu(record, name)}</TableCell>}
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}

const OPENING = 'block max-w-full truncate rounded-sm font-semibold outline-none focus-visible:ring-2 focus-visible:ring-ring group-hover/row:follow';

const isPlain = ({ button, metaKey, ctrlKey, shiftKey, altKey }: MouseEvent) => button === 0 && !metaKey && !ctrlKey && !shiftKey && !altKey;

function isOnRow(event: MouseEvent<HTMLElement>): boolean {
  const target = event.target as HTMLElement;
  return isPlain(event) && event.currentTarget.contains(target) && !target.closest(OWN_CONTROL) && !getSelection()?.toString();
}

const STEPS: Record<string, 'nextElementSibling' | 'previousElementSibling'> = { ArrowDown: 'nextElementSibling', ArrowUp: 'previousElementSibling' };

function walk(event: KeyboardEvent<HTMLElement>) {
  const step = STEPS[event.key];
  const opening = (event.target as HTMLElement).closest('[data-opens-row]');
  if (!step || !opening) return;
  event.preventDefault();
  const row = opening.closest('tr')!;
  const next = row[step]?.querySelector<HTMLElement>('[data-opens-row]');
  next?.focus();
  if (row.getAttribute('aria-current')) next?.click();
}

interface SortableHeadProps {
  name: string;
  className: string;
  choices: SortChoice[];
  sort: string;
  onSort?: (key: string) => void;
}

function SortableHead({ name, className, choices, sort, onSort }: SortableHeadProps) {
  const head = `h-8 text-xs font-medium text-muted-foreground ${className}`;
  if (choices.length === 0 || !onSort) return <TableHead className={head}>{name}</TableHead>;
  const place = choices.findIndex((choice) => choice.key === sort);
  const current = choices[place];
  const Icon = current?.direction === 'ascending' ? ArrowUpIcon : current?.direction === 'descending' ? ArrowDownIcon : ChevronsUpDownIcon;
  return (
    <TableHead className={head} aria-sort={current?.direction ?? 'none'}>
      <Button variant="ghost" size="xs" className={`-mx-2 ${current ? 'font-semibold text-foreground' : ''}`} onClick={() => onSort(choices[place + 1]?.key ?? '')}>
        {name}
        <Icon data-icon="inline-end" className={current ? '' : 'opacity-60'} />
      </Button>
    </TableHead>
  );
}
