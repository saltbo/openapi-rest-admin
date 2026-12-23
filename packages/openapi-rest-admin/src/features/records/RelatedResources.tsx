import { cn } from 'cn';
import { useQuery } from '@tanstack/react-query';
import { ArrowRightIcon, ChevronRightIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { RequestError } from '~/features/connection';
import { hasList, type ListedResource, missingValuesOf, pageUnder, prepareRequest, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { titleOfTag } from '~/shared/lib/names';
import { Button, buttonVariants } from '~/shared/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '~/shared/ui/collapsible';
import { Input } from '~/shared/ui/input';
import { RecordTable } from './RecordTable';
import { TableSkeleton } from './TableSkeleton';

const RELATED = 'related';
const MOST_TABS = 6;
const MOST_LINKS = 8;
const MOST_OPEN = 40;
const PREVIEWED = 10;

export function RelatedResources({ resource, address, isBrief = false }: { resource: Resource; address: string; isBrief?: boolean }) {
  const t = useText();
  const id = useId();
  const { children } = resource;
  if (children.length === 0) return null;
  const lists = children.filter(hasList);
  const others = children.filter((child) => !hasList(child));
  return (
    <section aria-labelledby={id} className="flex flex-col">
      <h2 id={id} className="flex h-9 items-center gap-2 px-4 font-semibold">
        {t.related}
        <span className="text-xs font-normal text-muted-foreground tabular-nums">{children.length}</span>
      </h2>
      {isBrief && children.length <= MOST_LINKS ? (
        <RelatedLinks related={[...lists, ...others]} address={address} />
      ) : lists.length > MOST_TABS || others.length > MOST_LINKS ? (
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
        <div className="flex flex-wrap gap-x-1 border-b px-2">
          {related.map((resource) => (
            <Button key={resource.id} variant="ghost" size="sm" className={`h-8 rounded-none border-b-2 text-sm ${resource === chosen ? 'border-b-foreground font-semibold' : 'border-b-transparent font-normal text-muted-foreground'}`} aria-pressed={resource === chosen} onClick={() => choose(resource)}>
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
    <div className="flex flex-col">
      {!needsValues && (
        <div className="w-full">
          {page.error ? (
            <div className="p-4">
              <RequestError error={page.error} onRetry={() => void page.refetch()} />
            </div>
          ) : !page.data ? (
            <TableSkeleton rows={PREVIEWED} />
          ) : page.data.records.length === 0 ? (
            <p className="border-b px-4 py-3 text-muted-foreground">{t.noRecords}</p>
          ) : (
            <RecordTable resource={resource} page={address} records={page.data.records.slice(0, PREVIEWED)} label={title} />
          )}
        </div>
      )}
      <Link to={pageOf(address)} className={cn(buttonVariants({ variant: 'outline', size: 'sm' }), 'm-3 self-start')}>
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
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 border-b px-4 pb-2">
      <Input type="search" className="h-7 max-w-72" aria-label={t.searchRelated} placeholder={t.searchRelated} value={query} onChange={(event) => setQuery(event.target.value)} />
      <p role="status" className={query ? 'text-muted-foreground' : 'sr-only'}>
        {t.relatedCount(found.length)}
      </p>
      </div>
      {groups.length > 1
        ? groups.map(([tag, grouped]) => (
            <Collapsible key={`${tag} ${isOpen}`} defaultOpen={isOpen}>
              <CollapsibleTrigger render={<Button variant="ghost" className="group/trigger w-full justify-start rounded-none border-b border-b-border px-4 aria-expanded:bg-transparent" />}>
                <ChevronRightIcon data-icon="inline-start" className="transition-transform group-aria-expanded/trigger:rotate-90" />
                {titleOfTag(tag) || t.other}
                <span className="ml-auto text-xs font-normal text-muted-foreground tabular-nums">{grouped.length}</span>
              </CollapsibleTrigger>
              <CollapsibleContent className="bg-muted">
                <RelatedLinks related={grouped} address={address} />
              </CollapsibleContent>
            </Collapsible>
          ))
        : <RelatedLinks related={found} address={address} />}
    </>
  );
}

function RelatedLinks({ related, address }: { related: Resource[]; address: string }) {
  const { pageOf } = useApi();
  return (
    <ul>
      {related.map((resource) => (
        <li key={resource.id} className="border-b">
          <Link
            to={pageOf(pageUnder(resource, address))}
            className="group/link flex min-h-8 min-w-0 flex-wrap items-center gap-x-3 px-4 py-1.5 outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset pointer-coarse:min-h-11"
          >
            <span className="font-medium wrap-anywhere">{resource.title}</span>
            <span className="min-w-0 flex-1 truncate text-right font-mono text-xs text-muted-foreground" title={resource.id}>
              {resource.id}
            </span>
            <ArrowRightIcon aria-hidden="true" className="size-3.5 text-muted-foreground group-hover/link:text-foreground" />
          </Link>
        </li>
      ))}
    </ul>
  );
}
