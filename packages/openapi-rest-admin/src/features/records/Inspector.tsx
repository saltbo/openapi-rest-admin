import { cn } from 'cn';
import { ChevronDownIcon, ChevronUpIcon, Maximize2Icon, XIcon } from 'lucide-react';
import { type ReactNode, useEffect, useRef } from 'react';
import { Link } from 'react-router';
import { ActionButtons } from '~/features/actions';
import { RequestError } from '~/features/connection';
import { takesValues, usePanel } from '~/features/editing';
import { recordPageOf, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button, buttonVariants } from '~/shared/ui/button';
import { Skeleton } from '~/shared/ui/skeleton';
import { can, canEdit, recordActionsOf } from './abilities';
import { nameOf, shownFields } from './fields';
import { RecordFields } from './FieldValue';
import { RelatedResources } from './RelatedResources';
import { useRecord } from './useRecord';

type Raw = Record<string, unknown>;

interface InspectorProps {
  resource: Resource;
  page: string;
  id?: string;
  listed?: Raw;
  place: number;
  count: number;
  hasRelated: boolean;
  onStep: (place: number) => void;
  onDelete: (record: Raw, name: string) => void;
  onClose: () => void;
}

export function Inspector({ resource, page, id, listed, place, count, hasRelated, onStep, onDelete, onClose }: InspectorProps) {
  const t = useText();
  const { pageOf, openedRecords } = useApi();
  const { open } = usePanel();
  const content = useRef<HTMLDivElement>(null);
  const address = id === undefined ? null : resource.recordAddress ? recordPageOf(resource, page, id) : `${page}/${encodeURIComponent(id)}`;
  const canRead = resource.recordAddress !== null && resource.operations.read !== undefined;
  const read = useRecord(resource, canRead ? address : null);
  const isObject = typeof read.data === 'object' && read.data !== null && !Array.isArray(read.data);
  const record = isObject ? (read.data as Raw) : listed;
  const title = (record && nameOf(resource, record)) ?? id ?? t.record;
  useEffect(() => {
    content.current?.scrollTo?.({ top: 0 });
    if (canRead && read.isSuccess && id !== undefined) openedRecords.add(page, id);
  }, [id, place, canRead, read.isSuccess, openedRecords, page]);

  return (
    <section aria-label={title} className="flex h-full min-w-0 flex-col bg-background">
      <div className="flex h-10 shrink-0 items-center gap-0.5 border-b bg-muted px-2">
        <Button variant="ghost" size="icon-sm" aria-label={t.previousRecord} title={t.previousRecord} disabled={place <= 0} onClick={() => onStep(place - 1)}>
          <ChevronUpIcon />
        </Button>
        <Button variant="ghost" size="icon-sm" aria-label={t.nextRecord} title={t.nextRecord} disabled={place < 0 || place >= count - 1} onClick={() => onStep(place + 1)}>
          <ChevronDownIcon />
        </Button>
        {place >= 0 && <span className="px-1.5 text-xs text-muted-foreground tabular-nums">{t.recordPlace(place + 1, count)}</span>}
        <span className="ml-auto" />
        {canRead && address && (
          <Link to={pageOf(address)} className={cn(buttonVariants({ variant: 'ghost', size: 'sm' }))}>
            <Maximize2Icon data-icon="inline-start" />
            {t.fullPage}
          </Link>
        )}
        <Button variant="ghost" size="icon-sm" aria-label={t.close} title={t.close} onClick={onClose}>
          <XIcon />
        </Button>
      </div>
      <div ref={content} className="scroller min-h-0 flex-1 overflow-y-auto overscroll-contain">
        <header className="flex flex-col gap-2 border-b px-4 py-3">
          <div>
            <h2 className="text-base font-semibold wrap-anywhere">{title}</h2>
            {id !== undefined && title !== id && <p className="font-mono text-xs wrap-anywhere text-muted-foreground">{id}</p>}
          </div>
          {record && id !== undefined && (
            <Commands>
              <ActionButtons actions={recordActionsOf(resource)} record={id} isCompact />
              {canEdit(resource) && (
                <Button size="sm" onClick={() => open({ kind: 'edit', record: id })}>
                  {t.editRecord}
                </Button>
              )}
              {can(resource, 'delete') && (
                <Button size="sm" variant="destructive" onClick={() => (takesValues(resource.operations.delete) ? open({ kind: 'delete', record: id }) : onDelete(record, id))}>
                  {t.deleteRecord}
                </Button>
              )}
            </Commands>
          )}
        </header>
        {read.error && (
          <div className="p-4">
            <RequestError error={read.error} onRetry={() => void read.refetch()} />
          </div>
        )}
        {!record && read.isLoading && (
          <div role="status" aria-label={t.loading} className="flex flex-col gap-3 p-4">
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-4" />
            ))}
          </div>
        )}
        {record && !read.error && <RecordFields record={record} fields={shownFields(resource, record)} schema={resource.schema} />}
        {hasRelated && !read.error && address && <RelatedResources resource={resource} address={address} isBrief />}
      </div>
    </section>
  );
}

function Commands({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-1.5 empty:hidden">{children}</div>;
}
