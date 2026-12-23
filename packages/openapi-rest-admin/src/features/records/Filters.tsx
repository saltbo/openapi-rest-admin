import { ArrowUpDownIcon, ListFilterIcon, SearchIcon, XIcon } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ListOptions } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from '~/shared/ui/dropdown-menu';
import { InputGroup, InputGroupAddon, InputGroupInput } from '~/shared/ui/input-group';
import { Panel } from '~/shared/ui/panel';
import { ValueForm } from '~/shared/ui/value-form';
import type { ListState } from './listState';

interface FiltersProps {
  name: string;
  label?: string;
  hint?: string;
  options: ListOptions;
  state: ListState;
  onChange: (changed: Partial<ListState>) => void;
}

export function Filters({ name, label, hint, options, state, onChange }: FiltersProps) {
  const t = useText();
  const [isOpen, setIsOpen] = useState(false);
  const { search, sorts, filters } = options;
  const applied = Object.entries(state.filters);
  if (!search && sorts.length === 0 && filters.length === 0) return null;
  return (
    <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b px-4 py-1.5">
        {search && <SearchField label={t.searchIn(name)} value={state.search} onSearch={(text) => onChange({ search: text })} />}
        {filters.length > 0 && (
          <Button variant="outline" size="sm" onClick={() => setIsOpen(true)}>
            <ListFilterIcon data-icon="inline-start" />
            {label ?? t.filter}
          </Button>
        )}
        {sorts.length > 0 && (
          <DropdownMenu>
            <DropdownMenuTrigger render={<Button variant="outline" size="sm" />}>
              <ArrowUpDownIcon data-icon="inline-start" />
              {t.sort}
            </DropdownMenuTrigger>
            <DropdownMenuContent className="max-h-96 w-auto min-w-48">
              <DropdownMenuGroup>
                <DropdownMenuLabel>{t.sortBy}</DropdownMenuLabel>
                <DropdownMenuRadioGroup value={state.sort} onValueChange={(sort: string) => onChange({ sort })}>
                  <DropdownMenuRadioItem value="">{t.sortDefault}</DropdownMenuRadioItem>
                  {sorts.map(({ key, field, direction }) => (
                    <DropdownMenuRadioItem key={key} value={key}>
                      {direction ? `${field}, ${t[direction]}` : field}
                    </DropdownMenuRadioItem>
                  ))}
                </DropdownMenuRadioGroup>
              </DropdownMenuGroup>
            </DropdownMenuContent>
          </DropdownMenu>
        )}
      {applied.length > 0 && (
        <ul className="flex min-w-0 flex-wrap items-center gap-1.5">
          {applied.map(([filter, values]) => (
            <li key={filter} className="flex h-7 max-w-full items-center rounded-md border border-follow bg-accent pl-2 text-accent-foreground">
              <span className="truncate font-medium">
                {filter}: {values.join(', ')}
              </span>
              <Button
                variant="ghost"
                size="icon-xs"
                aria-label={t.removeFilter(filter)}
                onClick={() => onChange({ filters: Object.fromEntries(applied.filter(([other]) => other !== filter)) })}
              >
                <XIcon />
              </Button>
            </li>
          ))}
          {applied.length > 1 && (
            <li>
              <Button variant="ghost" size="sm" onClick={() => onChange({ filters: {} })}>
                {t.clearFilters}
              </Button>
            </li>
          )}
        </ul>
      )}
      <Panel title={label ?? t.filters} description={hint ?? t.filtersHint} isOpen={isOpen} onClose={() => setIsOpen(false)}>
        <ValueForm
          asked={filters}
          initial={Object.fromEntries(applied.map(([filter, values]) => [filter, values.length > 1 ? values : values[0]]))}
          submit={label ? t.apply : t.applyFilters}
          onSubmit={(texts) => {
            setIsOpen(false);
            onChange({ filters: Object.fromEntries(Object.entries(texts).map(([filter, text]) => [filter, [text].flat()])) });
          }}
        />
      </Panel>
    </div>
  );
}

function SearchField({ label, value, onSearch }: { label: string; value: string; onSearch: (text: string) => void }) {
  const t = useText();
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  return (
    <form
      role="search"
      className="w-full @lg/main:w-72"
      onSubmit={(event) => {
        event.preventDefault();
        onSearch(text.trim());
      }}
    >
      <InputGroup className="h-7">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput type="search" enterKeyHint="search" aria-label={label} placeholder={label} value={text} onChange={(event) => setText(event.target.value)} />
        {value && (
          <InputGroupAddon align="inline-end">
            <Button type="button" variant="ghost" size="icon-xs" aria-label={t.removeFilter(t.search)} onClick={() => onSearch('')}>
              <XIcon />
            </Button>
          </InputGroupAddon>
        )}
      </InputGroup>
    </form>
  );
}
