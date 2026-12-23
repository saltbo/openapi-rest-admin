import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { PlusIcon, RefreshCwIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useLocation, useNavigate, useSearchParams } from 'react-router';
import { ActionButtons, ActionPanels } from '~/features/actions';
import { RequestError } from '~/features/connection';
import { CreatePanel, DeleteDialog, takesValues, usePanel } from '~/features/editing';
import { listOptionsOf, pageOfWhole, pageSizesOf, prepareRequest, type ListedResource, type ResourcePage, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '~/shared/ui/empty';
import { useWide } from '~/shared/ui/use-wide';
import { Panel } from '~/shared/ui/panel';
import { can, canEdit, identifierText, recordActionsOf } from './abilities';
import { RecordFields } from './FieldValue';
import { isUndescribed, shownFields } from './fields';
import { Filters } from './Filters';
import { Heading } from './Heading';
import { Inspector } from './Inspector';
import { ListedRecordPanel } from './ListedRecordPanel';
import { isFirstPage, type ListState, PAGE_SIZES, queryOf, readListState, writeListState } from './listState';
import { OpenRecord } from './OpenRecord';
import { Pager } from './Pager';
import { RecordTable } from './RecordTable';
import { RelatedResources } from './RelatedResources';
import { hasRowMenu, RowMenu } from './RowMenu';
import { TableSkeleton } from './TableSkeleton';
import { useInspected } from './useInspected';

type Raw = Record<string, unknown>;

const WIDE_ENOUGH_TO_INSPECT = 900;

export function RecordsPage({ resource, address }: { resource: ListedResource; address: string }) {
  const t = useText();
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const { client, connection, version } = useApi();
  const { panel, open, close } = usePanel();
  const { inspected, inspect, leave } = useInspected();
  const [measure, isWide] = useWide(WIDE_ENOUGH_TO_INSPECT);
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

  const records = shown?.records ?? [];
  const inspectedPlace = inspected === undefined ? -1 : records.findIndex((record) => identifierText(resource, record) === inspected);
  const canInspect = resource.recordAddress !== null && inspected !== undefined;
  const isViewedBeside = viewed !== undefined && isWide;
  const onView = resource.valueField === undefined || (leadsOnlyFromRow && resource.children.length > 0) ? (index: number) => open({ kind: 'view', record: String(index) }, { replaces: panel?.kind === 'view' }) : undefined;
  const step = (index: number) => {
    const id = identifierText(resource, records[index]);
    if (resource.recordAddress && id !== undefined) inspect(id);
    else onView?.(index);
  };
  const beside = canInspect ? (
    <Inspector
      resource={resource}
      page={address}
      id={inspected}
      listed={records[inspectedPlace]}
      place={inspectedPlace}
      count={records.length}
      hasRelated
      onStep={step}
      onDelete={(record, name) => setDeleting({ record, name })}
      onClose={leave}
    />
  ) : isViewedBeside ? (
    <Inspector
      resource={resource}
      page={address}
      id={viewedId}
      listed={viewed}
      place={Number(panel!.record)}
      count={records.length}
      hasRelated={leadsOnlyFromRow}
      onStep={step}
      onDelete={(record, name) => setDeleting({ record, name })}
      onClose={close}
    />
  ) : null;
  const list = (
    <>
      <Heading resource={resource} address={address} title={title} detail={decodeURI(address)}>
        <Button variant="ghost" size="icon" aria-label={t.refresh} onClick={() => void answer.refetch()}>
          <RefreshCwIcon className={answer.isFetching ? 'motion-safe:animate-spin' : undefined} />
        </Button>
        <ActionButtons actions={listActions} />
        {create && (
          <Button onClick={() => open({ kind: 'new' })}>
            <PlusIcon data-icon="inline-start" />
            {t.newRecord}
          </Button>
        )}
      </Heading>
      <Filters name={title} options={options} state={state} onChange={goTo} />
      {shown && isUndescribed(resource) && <p className="border-b px-4 py-2 text-muted-foreground">{t.fieldsNotDescribed}</p>}

      {answer.error ? (
        <div className="p-4">
          <RequestError error={answer.error} onRetry={() => void answer.refetch()} />
        </div>
      ) : !shown ? (
        <TableSkeleton />
      ) : shown.records.length === 0 ? (
        <NoRecords isFirst={isFirstPage(state.position)} isNarrowed={isNarrowed} onBack={goBack} onClear={() => goTo({ search: '', filters: {} })} />
      ) : (
        <div className={`min-h-64 flex-1 transition-opacity ${answer.isPlaceholderData ? 'opacity-60' : ''}`} aria-busy={answer.isFetching}>
          <RecordTable
            resource={resource}
            page={address}
            records={shown.records}
            label={title}
            sorts={options.sorts}
            sort={state.sort}
            onSort={(sort) => goTo({ sort })}
            onView={onView}
            onInspect={isWide ? step : undefined}
            inspected={canInspect ? inspectedPlace : isViewedBeside ? Number(panel!.record) : -1}
            rowMenu={
              hasRowMenu(resource)
                ? (record, name) => <RowMenu resource={resource} page={address} record={record} name={name} onDelete={() => setDeleting({ record, name })} />
                : undefined
            }
          />
        </div>
      )}
      {!identifier.recognized && identifier.reason === 'no-matching-field' && (
        <section aria-label={t.whichRecord} className="flex flex-col gap-3 border-t px-4 py-3">
          <p className="max-w-prose text-muted-foreground">{t.cannotIdentify(identifier.parameter!)}</p>
          {resource.recordAddress && (
            <div className="max-w-xl">
              <OpenRecord resource={resource} address={address} />
            </div>
          )}
        </section>
      )}
      {!answer.error && resource.recordAddress === null && !identifier.recognized && <RelatedResources resource={resource} address={address} isBrief />}
      {shown && shown.records.length > 0 && (
        <Pager
          shown={shown}
          state={state}
          sizes={sizes}
          canGoBack={canGoBack}
          onPrevious={goBack}
          onNext={() => goTo({ position: shown.next }, [...trail, location.search])}
          onChange={goTo}
        />
      )}
    </>
  );

  return (
    <div
      ref={measure}
      className="flex h-(--work-height) min-h-110"
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !beside || event.defaultPrevented || !event.currentTarget.contains(event.target as Node)) return;
        if (canInspect) leave();
        else close();
      }}
    >
      <div className={`min-w-0 flex-1 flex-col ${beside ? 'hidden @[900px]/main:flex' : 'flex'}`}>{list}</div>
      {beside && <div className="w-full min-w-0 @[900px]/main:w-[42%] @[900px]/main:max-w-160 @[900px]/main:min-w-100 @[900px]/main:border-l @[900px]/main:border-l-input">{beside}</div>}

      {panel?.kind === 'new' && create && <CreatePanel resource={resource} page={address} onClose={close} />}
      {viewed && !isViewedBeside && (
        <Panel title={viewedId ?? t.record} isOpen onClose={close}>
          <div className="-m-4 flex flex-col">
            <RecordFields record={viewed} fields={shownFields(resource, viewed)} schema={resource.schema} />
            {leadsOnlyFromRow && viewedId !== undefined && <RelatedResources resource={resource} address={`${address}/${encodeURIComponent(viewedId)}`} isBrief />}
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
          onDeleted={() => {
            if (deleting.name === inspected) leave();
            setDeleting(undefined);
          }}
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
    <Empty className="py-16">
      <EmptyHeader>
        <EmptyTitle className="text-base font-semibold">{title}</EmptyTitle>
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
