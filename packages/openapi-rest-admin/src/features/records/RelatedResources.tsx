import { cn } from 'cn';
import { useQuery } from '@tanstack/react-query';
import { ArrowRightIcon } from 'lucide-react';
import { useId, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { RequestError } from '~/features/connection';
import { missingValuesOf, PathParamResolver, prepareRequest, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { titleOf } from '~/shared/lib/names';
import { Button, buttonVariants } from '~/shared/ui/button';
import { Input } from '~/shared/ui/input';
import { RecordTable } from './RecordTable';
import { TableSkeleton } from './TableSkeleton';

const RELATED = 'related';
const MOST_TABS = 6;
const PREVIEWED = 5;

export function RelatedResources({ resource, address }: { resource: Resource; address: string }) {
  const t = useText();
  const id = useId();
  const { children } = resource;
  if (children.length === 0) return null;
  return (
    <section aria-labelledby={id} className="flex flex-col gap-4">
      <h2 id={id} className="text-base font-semibold">
        {t.related}
      </h2>
      {children.length <= MOST_TABS ? <Previews related={children} address={address} /> : <RelatedList related={children} address={address} />}
    </section>
  );
}

const addressIn = (address: string, { id }: Resource) => PathParamResolver.buildPath(id, PathParamResolver.extractPathParams(address, id));

function Previews({ related, address }: { related: Resource[]; address: string }) {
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
              {titleOf(resource.name)}
            </Button>
          ))}
        </div>
      )}
      <Preview key={chosen.id} resource={chosen} address={addressIn(address, chosen)} />
    </>
  );
}

function Preview({ resource, address }: { resource: Resource; address: string }) {
  const t = useText();
  const { client, version, pageOf } = useApi();
  const title = titleOf(resource.name);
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
  const { pageOf } = useApi();
  const [query, setQuery] = useState('');
  const wanted = query.trim().toLowerCase();
  const found = related.filter(({ id, name }) => `${titleOf(name)} ${id}`.toLowerCase().includes(wanted));
  return (
    <>
      <Input type="search" className="max-w-sm" aria-label={t.searchRelated} placeholder={t.searchRelated} value={query} onChange={(event) => setQuery(event.target.value)} />
      <p role="status" className="text-muted-foreground">
        {t.relatedCount(found.length)}
      </p>
      <ul className="grid gap-x-6 @3xl/admin:grid-cols-2">
        {found.map((resource) => (
          <li key={resource.id} className="border-b">
            <Link to={pageOf(addressIn(address, resource))} className="flex min-w-0 flex-col py-2 hover:text-primary">
              <span className="truncate font-medium">{titleOf(resource.name)}</span>
              <span className="truncate font-mono text-xs text-muted-foreground">{resource.id}</span>
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}
