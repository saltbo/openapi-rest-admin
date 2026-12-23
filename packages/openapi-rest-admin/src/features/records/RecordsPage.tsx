import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { InboxIcon, PlusIcon, RefreshCwIcon, SearchXIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { ActionButtons, ActionPanels } from '~/features/actions';
import { RequestError } from '~/features/connection';
import { CreatePanel, DeleteDialog, takesValues, usePanel } from '~/features/editing';
import { listOptionsOf, pageOfWhole, pageSizesOf, prepareRequest, type ListedResource, type ResourcePage, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '~/shared/ui/empty';
import { Panel } from '~/shared/ui/panel';
import { can, canEdit, identifierText, recordActionsOf } from './abilities';
import { arrangeRecord } from './arrangeRecord';
import { isUndescribed, shownFields } from './fields';
import { Filters } from './Filters';
import { Heading } from './Heading';
import { ListedRecordPanel } from './ListedRecordPanel';
import { isFirstPage, type ListState, PAGE_SIZES, queryOf, readListState, writeListState } from './listState';
import { OpenRecord } from './OpenRecord';
import { Pager } from './Pager';
import { RecordTable } from './RecordTable';
import { RecordView } from './RecordView';
import { RelatedResources } from './RelatedResources';
import { hasRowMenu, RowMenu } from './RowMenu';
import { TableSkeleton } from './TableSkeleton';

type Raw = Record<string, unknown>;

export function RecordsPage({ resource, address }: { resource: ListedResource; address: string }) {
  const t = useText();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { client, connection, version } = useApi();
  const { panel, open, close } = usePanel();
  const [deleting, setDeleting] = useState<{ record: Raw; name: string }>();

  const state = readListState(params);
  const options = useMemo(() => listOptionsOf(resource.operations.list, resource.pagination, connection.securitySchemes), [resource, connection]);
  const trail: string[] = location.state?.trail ?? [];
  const title = resource.title;
  const { create } = resource.operations;
  const identifier = resource.identifier;

  const comesWhole = resource.pagination.style === 'none' && 'page' in state.position;
  const { position, pageSize, ...narrowing } = state;
  const answer = useQuery<ResourcePage<Raw>>({
    queryKey: ['records', resource.id, address, comesWhole ? narrowing : state, version],
    queryFn: async () => {
      const { options: request } = prepareRequest(resource, 'list', address);
      return client.list(resource, { ...request, query: queryOf(state, options), position, pageSize });
    },
    placeholderData: keepPreviousData,
  });
  const whole = answer.data && comesWhole ? pageOfWhole(answer.data, position, pageSize) : undefined;
  const shown = whole ?? answer.data;

  const goTo = (changed: Partial<ListState>, nextTrail: string[] = []) =>
    setParams(writeListState(params, { ...state, position: { page: 1 }, ...changed }, connection.securitySchemes), { state: { trail: nextTrail } });
  const goBack = () => {
    if ('page' in position) {
      const { isNumbered, total = 0, pageSize = state.pageSize } = shown ?? {};
      const last = isNumbered ? Math.max(1, Math.ceil(total / pageSize)) : position.page;
      return goTo({ position: { page: Math.min(position.page - 1, last) } });
    }
    if (trail.length === 0) return goTo({});
    void navigate({ search: trail.at(-1) }, { state: { trail: trail.slice(0, -1) } });
  };
  const canGoBack = 'page' in state.position || trail.length > 0;

  const isNarrowed = Boolean(state.search) || Object.keys(state.filters).length > 0;
  const sizes = whole ? PAGE_SIZES : pageSizesOf(resource, PAGE_SIZES);
  const viewed = panel?.kind === 'view' ? shown?.records[Number(panel.record)] : undefined;
  const listActions = resource.actions.filter((action) => !action.onRecord);
  const recordActions = recordActionsOf(resource);
  const leadsOnlyFromRow = resource.recordAddress === null && identifier.recognized;
  const viewedId = viewed && identifierText(resource, viewed);
  const opensRecord = (panel?.kind === 'edit' && canEdit(resource)) ||
    (panel?.kind === 'delete' && can(resource, 'delete') && takesValues(resource.operations.delete)) ||
    (panel?.kind === 'action' && recordActions.some((action) => action.name === panel.action));

  return (
    <div className="flex flex-1 flex-col">
      <Heading resource={resource} address={address} title={title} detail={decodeURI(address)}>
        <Button variant="ghost" size="icon-sm" aria-label={t.refresh} onClick={() => void answer.refetch()}>
          <RefreshCwIcon className={answer.isFetching ? 'motion-safe:animate-spin' : undefined} />
        </Button>
        <ActionButtons actions={listActions} />
        {create && (
          <Button size="sm" onClick={() => open({ kind: 'new' })}>
            <PlusIcon data-icon="inline-start" />
            {t.newRecord}
          </Button>
        )}
      </Heading>
      <Filters name={title} options={options} state={state} onChange={goTo} />

      {answer.error ? (
        <div className="px-4 py-2 @4xl/admin:px-5">
          <RequestError error={answer.error} onRetry={() => void answer.refetch()} />
        </div>
      ) : !shown ? (
        <TableSkeleton />
      ) : shown.records.length === 0 ? (
        <NoRecords isFirst={isFirstPage(state.position)} isNarrowed={isNarrowed} onBack={goBack} onClear={() => goTo({ search: '', filters: {} })} />
      ) : (
        <div className={`flex flex-col transition-opacity ${answer.isPlaceholderData ? 'opacity-60' : ''}`} aria-busy={answer.isFetching}>
          {isUndescribed(resource) && <p className="px-4 pb-2.5 text-muted-foreground @4xl/admin:px-5">{t.fieldsNotDescribed}</p>}
          <RecordTable
            resource={resource}
            page={address}
            records={shown.records}
            label={title}
            sorts={options.sorts}
            sort={state.sort}
            onSort={(sort) => goTo({ sort })}
            onView={resource.valueField === undefined || (leadsOnlyFromRow && resource.children.length > 0) ? (index) => open({ kind: 'view', record: String(index) }) : undefined}
            rowMenu={
              hasRowMenu(resource)
                ? (record, name) => <RowMenu resource={resource} page={address} record={record} name={name} onDelete={() => setDeleting({ record, name })} />
                : undefined
            }
          />
          <Pager
            shown={shown}
            state={state}
            sizes={sizes}
            canGoBack={canGoBack}
            onPrevious={goBack}
            onNext={() => goTo({ position: shown.next }, [...trail, location.search])}
            onChange={goTo}
          />
        </div>
      )}
      {!identifier.recognized && identifier.reason === 'no-matching-field' && (
        <section aria-label={t.whichRecord} className="flex max-w-xl flex-col gap-4 px-4 py-5 @4xl/admin:px-5">
          <p className="text-muted-foreground">{t.cannotIdentify(identifier.parameter!)}</p>
          {resource.recordAddress && <OpenRecord resource={resource} address={address} />}
        </section>
      )}

      {!answer.error && resource.recordAddress === null && !identifier.recognized && resource.children.length > 0 && <div className="px-4 py-5 @4xl/admin:px-5"><RelatedResources resource={resource} address={address} /></div>}

      {panel?.kind === 'new' && create && <CreatePanel resource={resource} page={address} onClose={close} />}
      {viewed && (
        <Panel title={viewedId ?? t.record} isOpen onClose={close}>
          <div className="@container flex flex-col gap-6">
            <RecordView label={viewedId ?? t.record} arranged={arrangeRecord(viewed, shownFields(resource, viewed), resource.schema, undefined, false)} />
            {leadsOnlyFromRow && viewedId !== undefined && <RelatedResources resource={resource} address={`${address}/${encodeURIComponent(viewedId)}`} />}
          </div>
        </Panel>
      )}
      {panel?.kind === 'actions' && panel.record !== undefined ? (
        <ActionPanels resource={resource} actions={recordActions} page={address} name={panel.record} title={panel.record} />
      ) : (
        <ActionPanels resource={resource} actions={listActions} page={address} name="" title={title} />
      )}
      {opensRecord && panel && <ListedRecordPanel key={panel.record} resource={resource} page={address} panel={panel} listed={shown?.records} onClose={close} />}
      {deleting && (
        <DeleteDialog
          resource={resource}
          page={address}
          record={deleting.record}
          name={deleting.name}
          onDeleted={() => setDeleting(undefined)}
          onClose={() => setDeleting(undefined)}
        />
      )}
    </div>
  );
}

interface NoRecordsProps {
  isFirst: boolean;
  isNarrowed: boolean;
  onBack: () => void;
  onClear: () => void;
}

function NoRecords({ isFirst, isNarrowed, onBack, onClear }: NoRecordsProps) {
  const t = useText();
  const [title, hint] = !isFirst ? [t.noMorePages, t.noMorePagesHint] : isNarrowed ? [t.noMatches, t.noMatchesHint] : [t.noRecords, t.noRecordsHint];
  return (
    <Empty className="flex-none rounded-none border-t border-solid py-20">
      <EmptyHeader>
        <EmptyMedia variant="icon">{isNarrowed ? <SearchXIcon /> : <InboxIcon />}</EmptyMedia>
        <EmptyTitle>{title}</EmptyTitle>
        <EmptyDescription>{hint}</EmptyDescription>
      </EmptyHeader>
      {(!isFirst || isNarrowed) && (
        <EmptyContent>
          <Button variant="outline" onClick={isFirst ? onClear : onBack}>
            {isFirst ? t.clearFilters : t.previousPage}
          </Button>
        </EmptyContent>
      )}
    </Empty>
  );
}
