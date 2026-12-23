import { ChevronRightIcon, SearchIcon } from 'lucide-react';
import { type ReactNode, useDeferredValue, useMemo, useState } from 'react';
import { Link } from 'react-router';
import { type ActionGroup, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { titleOfTag } from '~/shared/lib/names';
import { Button } from '~/shared/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/shared/ui/collapsible';
import { InputGroup, InputGroupAddon, InputGroupInput } from '~/shared/ui/input-group';
import { findActionGroups, findResources, groupByTag, hasOnlyActions, indexActions, type IndexedActions, type IndexedResource, indexResources, standsAlone, repeatedTitles, type ResourceGroup } from './resourceIndex';

const MOST_OPEN_ENTRIES = 30;
const MOST_RESULTS = 50;

interface NavigationProps {
  current: Resource | ActionGroup | null;
  onNavigate?: () => void;
}

export function Navigation({ current, onNavigate }: NavigationProps) {
  const t = useText();
  const { parser } = useApi();
  const [query, setQuery] = useState('');
  const wanted = useDeferredValue(query.trim());
  const entries = useMemo(() => indexResources(parser.getResources()), [parser]);
  const groups = useMemo(() => groupByTag(entries, parser.getActionGroups()), [entries, parser]);
  const actions = useMemo(() => indexActions(parser.getActionGroups()), [parser]);
  const top = current && 'kind' in current ? topOf(current) : current;
  const isSmall = entries.length <= MOST_OPEN_ENTRIES;

  return (
    <nav aria-label={t.resources} className="flex flex-col gap-2">
      <InputGroup className="h-7 border-transparent bg-background shadow-sheet dark:bg-background">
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
        <Results entries={entries} actions={actions} query={wanted} onNavigate={onNavigate} />
      ) : groups.length === 1 && groups[0].tag === '' ? (
        <GroupEntries group={groups[0]} onNavigate={onNavigate} current={top} />
      ) : (
        <div className="flex flex-col gap-px">
          {groups.map((group) => hasOnlyActions(group) ? (
            <ActionsEntry key={group.key} group={group.actions!} title={titleOfTag(group.tag) || t.actions} isCurrent={group.actions === top} onNavigate={onNavigate} />
          ) : standsAlone(group) ? (
            <Entries key={group.key} entries={group.entries} current={top} onNavigate={onNavigate} />
          ) : (
            <Group
              key={`${group.key} ${holds(group, top)}`}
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

function topOf(resource: Resource): Resource {
  return resource.parent ? topOf(resource.parent) : resource;
}

type Current = Resource | ActionGroup | null;

const holds = ({ entries, details, actions }: ResourceGroup, current: Current) =>
  current !== null && (actions === current || [...entries, ...details].some(({ resource }) => resource === current));

interface EntriesProps {
  entries: IndexedResource[];
  current: Current;
  onNavigate?: () => void;
}

function Group({ group, isOpen, current, onNavigate }: { group: ResourceGroup; isOpen: boolean; current: Current; onNavigate?: () => void }) {
  const t = useText();
  return (
    <Section title={titleOfTag(group.tag) || t.other} isOpen={isOpen}>
      <GroupEntries group={group} current={current} onNavigate={onNavigate} />
    </Section>
  );
}

function GroupEntries({ group: { entries, details, actions }, current, onNavigate }: { group: ResourceGroup; current: Current; onNavigate?: () => void }) {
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
      {actions && <ActionsEntry group={actions} title={t.actions} isCurrent={actions === current} onNavigate={onNavigate} />}
    </>
  );
}

function Section({ title, isOpen, children }: { title: string; isOpen: boolean; children: ReactNode }) {
  return (
    <Collapsible defaultOpen={isOpen}>
      <CollapsibleTrigger render={<Button variant="ghost" className="group/trigger h-7 w-full justify-start px-1.5 text-xs text-muted-foreground hover:bg-background/60 aria-expanded:bg-transparent aria-expanded:hover:bg-background/60" />}>
        <ChevronRightIcon data-icon="inline-start" className="size-3.5 transition-transform group-aria-expanded/trigger:rotate-90" />
        <span className="truncate">{title}</span>
      </CollapsibleTrigger>
      <CollapsibleContent className="pb-1.5 pl-3.5">{children}</CollapsibleContent>
    </Collapsible>
  );
}

function Entries({ entries, current, onNavigate }: EntriesProps) {
  const repeated = repeatedTitles(entries);
  return (
    <ul className="flex flex-col gap-px">
      {entries.map((entry) => (
        <li key={entry.resource.id}>
          <Entry entry={entry} showsAddress={repeated.has(entry.title)} isCurrent={entry.resource === current} onNavigate={onNavigate} />
        </li>
      ))}
    </ul>
  );
}

function Results({ entries, actions, query, onNavigate }: { entries: IndexedResource[]; actions: IndexedActions[]; query: string; onNavigate?: () => void }) {
  const t = useText();
  const found = findResources(entries, query);
  const foundActions = findActionGroups(actions, query);
  const shown = found.slice(0, MOST_RESULTS);
  return (
    <>
      <p role="status" className="px-2 text-xs text-muted-foreground">
        {found.length > 0 || foundActions.length === 0 ? (found.length > 0 ? t.resourceCount(found.length) : t.noResourceFound(query)) : t.actionGroupCount(foundActions.length)}
      </p>
      {found.length + foundActions.length === 0 && <p className="px-2 text-xs text-muted-foreground">{t.noResourceFoundHint}</p>}
      <ul aria-label={t.searchResults} className="flex flex-col gap-px">
        {shown.map((entry) => (
          <li key={entry.resource.id}>
            <Entry entry={entry} showsAddress isCurrent={false} onNavigate={onNavigate} />
          </li>
        ))}
        {foundActions.map((group) => (
          <li key={`actions ${group.tag}`}>
            <ActionsEntry group={group} title={group.tag ? `${titleOfTag(group.tag)}: ${t.actions}` : t.actions} isCurrent={false} onNavigate={onNavigate} />
          </li>
        ))}
      </ul>
      {found.length > shown.length && <p className="px-2 text-xs text-muted-foreground">{t.moreResults(found.length - shown.length)}</p>}
    </>
  );
}

const ENTRY =
  'flex min-h-7 min-w-0 flex-col justify-center rounded-md px-2 py-1 outline-none hover:bg-background/60 focus-visible:ring-3 focus-visible:ring-ring aria-[current=page]:bg-background aria-[current=page]:font-semibold aria-[current=page]:shadow-sheet';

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
      className={ENTRY}
    >
      <span className="truncate">{title}</span>
      {showsAddress && <span className="font-mono text-xs font-normal wrap-anywhere text-muted-foreground">{resource.id}</span>}
    </Link>
  );
}

function ActionsEntry({ group, title, isCurrent, onNavigate }: { group: ActionGroup; title: string; isCurrent: boolean; onNavigate?: () => void }) {
  const { groupPageOf } = useApi();
  return (
    <Link to={groupPageOf(group.tag)} onClick={onNavigate} aria-current={isCurrent ? 'page' : undefined} className={ENTRY}>
      <span className="truncate">{title}</span>
    </Link>
  );
}
