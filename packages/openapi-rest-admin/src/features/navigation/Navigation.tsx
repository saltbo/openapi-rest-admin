import { ChevronRightIcon, SearchIcon } from 'lucide-react';
import { type ReactNode, useDeferredValue, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/shared/ui/collapsible';
import { InputGroup, InputGroupAddon, InputGroupInput } from '~/shared/ui/input-group';
import { findResources, groupByTag, type IndexedResource, indexResources, isNamedByItsEntry, repeatedTitles, type ResourceGroup } from './resourceIndex';

const MOST_OPEN_ENTRIES = 30;
const MOST_RESULTS = 50;

interface NavigationProps {
  current: Resource | null;
  onNavigate?: () => void;
}

export function Navigation({ current, onNavigate }: NavigationProps) {
  const t = useText();
  const { parser } = useApi();
  const [query, setQuery] = useState('');
  const wanted = useDeferredValue(query.trim());
  const entries = useMemo(() => indexResources(parser.getResources()), [parser]);
  const groups = useMemo(() => groupByTag(entries), [entries]);
  const top = topOf(current);
  const isSmall = entries.length <= MOST_OPEN_ENTRIES;

  return (
    <nav aria-label={t.resources} className="flex flex-col gap-3">
      <InputGroup className="bg-background">
        <InputGroupAddon>
          <SearchIcon />
        </InputGroupAddon>
        <InputGroupInput
          type="search"
          aria-label={t.searchResources}
          placeholder={t.searchResources}
          value={query}
          onChange={(event) => setQuery(event.target.value)}
        />
      </InputGroup>
      {wanted ? (
        <Results entries={entries} query={wanted} onNavigate={onNavigate} />
      ) : groups.length === 1 && groups[0].tag === '' ? (
        <GroupEntries group={groups[0]} onNavigate={onNavigate} current={top} />
      ) : (
        <div className="flex flex-col gap-1">
          {groups.map((group) => isNamedByItsEntry(group) ? (
            <Entries key={group.tag} entries={group.entries} current={top} onNavigate={onNavigate} />
          ) : (
            <Group
              key={`${group.tag} ${holds(group, top)}`}
              group={group}
              isOpen={isSmall || holds(group, top)}
              current={top}
              onNavigate={onNavigate}
            />
          ))}
        </div>
      )}
    </nav>
  );
}

function topOf(resource: Resource | null): Resource | null {
  return resource?.parent ? topOf(resource.parent) : resource;
}

const holds = ({ entries, details }: ResourceGroup, current: Resource | null) => [...entries, ...details].some(({ resource }) => resource === current);

interface EntriesProps {
  entries: IndexedResource[];
  current: Resource | null;
  onNavigate?: () => void;
}

function Group({ group, isOpen, current, onNavigate }: { group: ResourceGroup; isOpen: boolean; current: Resource | null; onNavigate?: () => void }) {
  const t = useText();
  return (
    <Section title={group.tag || t.other} isOpen={isOpen}>
      <GroupEntries group={group} current={current} onNavigate={onNavigate} />
    </Section>
  );
}

function GroupEntries({ group: { entries, details }, current, onNavigate }: { group: ResourceGroup; current: Resource | null; onNavigate?: () => void }) {
  const t = useText();
  const isCurrent = details.some(({ resource }) => resource === current);
  return (
    <>
      <Entries entries={entries} current={current} onNavigate={onNavigate} />
      {details.length > 0 && (
        <Section key={String(isCurrent)} title={t.settingsAndDetails} isOpen={isCurrent}>
          <Entries entries={details} current={current} onNavigate={onNavigate} />
        </Section>
      )}
    </>
  );
}

function Section({ title, isOpen, children }: { title: string; isOpen: boolean; children: ReactNode }) {
  return (
    <Collapsible defaultOpen={isOpen}>
      <CollapsibleTrigger render={<Button variant="ghost" className="group/trigger w-full justify-start px-2 text-muted-foreground aria-expanded:bg-transparent aria-expanded:hover:bg-muted" />}>
        <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
        <span className="truncate">{title}</span>
      </CollapsibleTrigger>
      <CollapsibleContent className="pt-0.5 pb-2 pl-4">{children}</CollapsibleContent>
    </Collapsible>
  );
}

function Entries({ entries, current, onNavigate }: EntriesProps) {
  const repeated = repeatedTitles(entries);
  return (
    <ul className="flex flex-col gap-0.5">
      {entries.map((entry) => (
        <li key={entry.resource.id}>
          <Entry entry={entry} showsAddress={repeated.has(entry.title)} isCurrent={entry.resource === current} onNavigate={onNavigate} />
        </li>
      ))}
    </ul>
  );
}

function Results({ entries, query, onNavigate }: { entries: IndexedResource[]; query: string; onNavigate?: () => void }) {
  const t = useText();
  const found = findResources(entries, query);
  const shown = found.slice(0, MOST_RESULTS);
  return (
    <>
      <p role="status" className="px-2 text-xs text-muted-foreground">
        {found.length > 0 ? t.resourceCount(found.length) : t.noResourceFound(query)}
      </p>
      {found.length === 0 && <p className="px-2 text-xs text-muted-foreground">{t.noResourceFoundHint}</p>}
      <ul aria-label={t.searchResults} className="flex flex-col gap-0.5">
        {shown.map((entry) => (
          <li key={entry.resource.id}>
            <Entry entry={entry} showsAddress isCurrent={false} onNavigate={onNavigate} />
          </li>
        ))}
      </ul>
      {found.length > shown.length && <p className="px-2 text-xs text-muted-foreground">{t.moreResults(found.length - shown.length)}</p>}
    </>
  );
}

interface EntryProps {
  entry: IndexedResource;
  showsAddress: boolean;
  isCurrent: boolean;
  onNavigate?: () => void;
}

function Entry({ entry: { resource, title }, showsAddress, isCurrent, onNavigate }: EntryProps) {
  const { pageOf } = useApi();
  return (
    <Link
      to={pageOf(resource.id)}
      onClick={onNavigate}
      aria-label={showsAddress ? undefined : title}
      aria-current={isCurrent ? 'page' : undefined}
      className="flex min-h-8 min-w-0 flex-col justify-center rounded-md px-2 py-1 outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring aria-[current=page]:bg-accent aria-[current=page]:font-medium aria-[current=page]:text-accent-foreground"
    >
      <span className="truncate">{title}</span>
      {showsAddress && <span className="font-mono text-xs font-normal wrap-anywhere text-muted-foreground">{resource.id}</span>}
    </Link>
  );
}

