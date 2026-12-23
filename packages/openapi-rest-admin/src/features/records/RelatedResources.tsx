import { cn } from 'cn';
import { useQuery } from '@tanstack/react-query';
import { ArrowRightIcon, ChevronRightIcon } from 'lucide-react';
import { type ReactNode, useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { RequestError } from '~/features/connection';
import { hasList, type ListedResource, missingValuesOf, pageUnder, prepareRequest, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { titleOfTag } from '~/shared/lib/names';
import { Button, buttonVariants } from '~/shared/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/shared/ui/collapsible';
import { TabsContent, TabsList, Tabs, TabsTrigger } from '~/shared/ui/tabs';
import { useApiNames } from '~/shared/ui/field-name';
import { Input } from '~/shared/ui/input';
import { RecordTable } from './RecordTable';
import { TableSkeleton } from './TableSkeleton';

const RELATED = 'related';
const DETAILS = 'details';
const ALL = 'all';
const MOST_TABS = 6;
const MOST_LINKS = 8;
const MOST_OPEN = 40;
const PREVIEWED = 10;

interface RelatedTabsProps {
  resource: Resource;
  address: string;
  first: string;
  heading: (tabs?: ReactNode) => ReactNode;
  children: ReactNode;
}

export function RelatedTabs({ resource, address, first, heading, children }: RelatedTabsProps) {
  const t = useText();
  const [params, setParams] = useSearchParams();
  const { children: related } = resource;
  if (related.length === 0) {
    return (
      <div className="flex flex-col gap-5">
        {heading()}
        {children}
      </div>
    );
  }
  const lists = related.filter(hasList).sort((a, b) => weightOf(b) - weightOf(a));
  const isMany = lists.length > MOST_TABS;
  const shown = lists.slice(0, isMany ? MOST_TABS - 1 : MOST_TABS);
  const others = isMany ? related : related.filter((child) => !hasList(child));
  const asked = params.get(RELATED);
  const chosen = shown.some(({ id }) => id === asked) || (asked === ALL && others.length > 0) ? asked! : DETAILS;
  const choose = (tab: string) => {
    const next = new URLSearchParams(params);
    if (tab === DETAILS) next.delete(RELATED);
    else next.set(RELATED, tab);
    setParams(next, { replace: true });
  };
  return (
    <Tabs value={chosen} onValueChange={(tab: string) => choose(tab)} className="gap-5">
      {heading(
        <TabsList
          variant="line"
          aria-label={t.related}
          className="mt-1.5 -ml-3 max-w-[calc(100%+var(--page)+--spacing(3))] justify-start gap-0 overflow-x-auto overflow-y-hidden pb-0 group-data-horizontal/tabs:h-11 [scrollbar-width:none]"
        >
          <Tab value={DETAILS}>{first}</Tab>
          {shown.map(({ id, title }) => (
            <Tab key={id} value={id}>
              {title}
            </Tab>
          ))}
          {others.length > 0 && <Tab value={ALL}>{isMany ? t.allRelated(related.length) : t.related}</Tab>}
        </TabsList>,
      )}
      <TabsContent value={DETAILS} className="flex flex-col gap-5">
        {children}
      </TabsContent>
      {shown.map((list) => (
        <TabsContent key={list.id} value={list.id}>
          <Preview resource={list} address={pageUnder(list, address)} />
        </TabsContent>
      ))}
      {others.length > 0 && (
        <TabsContent value={ALL} className="flex flex-col gap-4">
          {others.length > MOST_LINKS ? <RelatedList related={others} address={address} /> : <RelatedLinks related={others} address={address} />}
        </TabsContent>
      )}
    </Tabs>
  );
}

const weightOf = ({ operations, actions, children }: Resource) => 2 * Object.keys(operations).length + actions.length + children.length;

function Tab({ value, children }: { value: string; children: ReactNode }) {
  return (
    <TabsTrigger
      value={value}
      className="h-full flex-none rounded-lg px-3 text-wash-muted hover:text-wash-foreground group-data-horizontal/tabs:after:inset-x-3 group-data-horizontal/tabs:after:bottom-0 group-data-horizontal/tabs:after:h-[3px] after:rounded-t-full after:bg-primary data-active:font-semibold data-active:text-wash-foreground dark:text-wash-muted dark:hover:text-wash-foreground dark:data-active:text-wash-foreground"
    >
      {children}
    </TabsTrigger>
  );
}

export function RelatedResources({ resource, address }: { resource: Resource; address: string }) {
  const t = useText();
  const id = useId();
  const { children } = resource;
  if (children.length === 0) return null;
  const lists = children.filter(hasList);
  const others = children.filter((child) => !hasList(child));
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="text-lg font-semibold">
        {t.related}
      </h2>
      {lists.length > MOST_TABS || others.length > MOST_LINKS ? (
        <RelatedList related={[...lists, ...others]} address={address} />
      ) : (
        <>
          {lists.length > 0 && <Previews related={lists} address={address} />}
          {others.length > 0 && <RelatedLinks related={others} address={address} />}
        </>
      )}
    </section>
  );
}

function Previews({ related, address }: { related: ListedResource[]; address: string }) {
  const [params, setParams] = useSearchParams();
  const chosen = related.find(({ id }) => id === params.get(RELATED)) ?? related[0];
  const choose = ({ id }: Resource) => {
    const next = new URLSearchParams(params);
    next.set(RELATED, id);
    setParams(next, { replace: true });
  };
  return (
    <>
      {related.length > 1 && (
        <div className="flex flex-wrap gap-1">
          {related.map((resource) => (
            <Button key={resource.id} variant={resource === chosen ? 'secondary' : 'ghost'} aria-pressed={resource === chosen} onClick={() => choose(resource)}>
              {resource.title}
            </Button>
          ))}
        </div>
      )}
      <Preview key={chosen.id} resource={chosen} address={pageUnder(chosen, address)} />
    </>
  );
}

function Preview({ resource, address }: { resource: ListedResource; address: string }) {
  const t = useText();
  const { client, version, pageOf } = useApi();
  const title = resource.title;
  const needsValues = missingValuesOf(resource.id, address).length > 0;
  const page = useQuery({
    queryKey: ['records', resource.id, address, 'preview', version],
    enabled: !needsValues,
    queryFn: async () => client.list(resource, { ...prepareRequest(resource, 'list', address).options, pageSize: PREVIEWED }),
  });
  return (
    <div className="flex flex-col items-start gap-3">
      {!needsValues && (
        <div className="w-full">
          {page.error ? (
            <RequestError error={page.error} onRetry={() => void page.refetch()} />
          ) : !page.data ? (
            <TableSkeleton />
          ) : page.data.records.length === 0 ? (
            <p className="text-muted-foreground">{t.noRecords}</p>
          ) : (
            <RecordTable resource={resource} page={address} records={page.data.records.slice(0, PREVIEWED)} label={title} />
          )}
        </div>
      )}
      <Link to={pageOf(address)} className={cn(buttonVariants({ variant: 'outline' }))}>
        {t.openList(title)}
        <ArrowRightIcon data-icon="inline-end" />
      </Link>
    </div>
  );
}

function RelatedList({ related, address }: { related: Resource[]; address: string }) {
  const t = useText();
  const [query, setQuery] = useState('');
  const words = query.trim().toLowerCase().split(/\s+/);
  const found = related.filter(({ id, title, tags }) => words.every((word) => `${title} ${id} ${tags.join(' ')}`.toLowerCase().includes(word)));
  const isOpen = found.length <= MOST_OPEN;
  const groups = [...Map.groupBy(found, ({ tags }) => tags[0] ?? '')];
  return (
    <>
      <Input type="search" className="max-w-sm bg-background" aria-label={t.searchRelated} placeholder={t.searchRelated} value={query} onChange={(event) => setQuery(event.target.value)} />
      <p role="status" className="text-muted-foreground">
        {t.relatedCount(found.length)}
      </p>
      {groups.length > 1 ? (
        groups.map(([tag, grouped]) => (
          <Collapsible key={`${tag} ${isOpen}`} defaultOpen={isOpen}>
            <CollapsibleTrigger render={<Button variant="ghost" className="group/trigger -ml-2.5 text-muted-foreground" />}>
              <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
              {titleOfTag(tag) || t.other} ({grouped.length})
            </CollapsibleTrigger>
            <CollapsibleContent className="pl-5">
              <RelatedLinks related={grouped} address={address} />
            </CollapsibleContent>
          </Collapsible>
        ))
      ) : (
        <RelatedLinks related={found} address={address} />
      )}
    </>
  );
}

function RelatedLinks({ related, address }: { related: Resource[]; address: string }) {
  const { pageOf } = useApi();
  const showsApiNames = useApiNames();
  const repeated = new Set(related.map(({ title }) => title).filter((title, index, all) => all.indexOf(title) !== index));
  return (
    <ul className="-mx-3 grid gap-x-2 @2xl/admin:grid-cols-2 @5xl/admin:grid-cols-3">
      {related.map((resource) => (
        <li key={resource.id}>
          <Link
            to={pageOf(pageUnder(resource, address))}
            title={resource.id}
            className="flex min-w-0 flex-col rounded-lg px-3 py-2 outline-none hover:bg-wash hover:text-wash-foreground focus-visible:ring-3 focus-visible:ring-ring"
          >
            <span className="truncate font-medium">{resource.title}</span>
            {(showsApiNames || repeated.has(resource.title)) && <span className="truncate font-mono text-xs text-muted-foreground">{resource.id}</span>}
          </Link>
        </li>
      ))}
    </ul>
  );
}
