import { InboxIcon } from 'lucide-react';
import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ActionButtons, ActionPanels } from '~/features/actions';
import { RequestError } from '~/features/connection';
import { CreatePanel, DeleteDialog, DeletePanel, EditPanel, editRoleOf, takesValues, usePanel } from '~/features/editing';
import { ApiError, readOptionsOf, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '~/shared/ui/empty';
import { arrangeRecord } from './arrangeRecord';
import { shownFields } from './fields';
import { FullValue } from './FieldValue';
import { Filters } from './Filters';
import { PageBar, PageTitle } from './Heading';
import { queryOf, readListState, writeListState } from './listState';
import { RecordView } from './RecordView';
import { RelatedResources } from './RelatedResources';
import { RecordSkeleton } from './TableSkeleton';
import { useObject } from './useRecord';

type Raw = Record<string, unknown>;

export function ObjectPage({ resource, address }: { resource: Resource; address: string }) {
  const t = useText();
  const { connection } = useApi();
  const { panel, open, close } = usePanel();
  const [params, setParams] = useSearchParams();
  const [isDeleting, setIsDeleting] = useState(false);
  const { title, operations } = resource;
  const options = useMemo(() => readOptionsOf(operations.read!, connection.securitySchemes), [operations, connection]);
  const state = readListState(params);
  const read = useObject(resource, address, queryOf(state, options));

  const isMissing = read.error instanceof ApiError && read.error.status === 404;
  const editRole = editRoleOf(resource);
  const canEdit = operations[editRole] !== undefined;
  const createRole = (['create', 'replace', 'update'] as const).find((role) => operations[role]);
  const object = read.error ? undefined : objectOf(read.data);
  const arranged = object && arrangeRecord(object, shownFields(resource, object), resource.schema, undefined, true);
  const related = resource.children.length > 0 ? <RelatedResources resource={resource} address={address} /> : undefined;
  const head = (
    <>
      <PageTitle title={title} detail={resource.parent ? decodeURI(address) : undefined} states={arranged?.states} />
      <Filters
        name={title}
        label={t.options}
        hint={t.optionsHint}
        options={options}
        state={state}
        onChange={(changed) => setParams(writeListState(params, { ...state, ...changed }, connection.securitySchemes))}
      />
    </>
  );
  const startDelete = () => (takesValues(operations.delete) ? open({ kind: 'delete' }) : setIsDeleting(true));

  return (
    <div className="flex flex-1 flex-col">
      <PageBar resource={resource} address={address}>
        {(read.isSuccess || isMissing) && <ActionButtons actions={resource.actions} />}
        {!read.error && !read.isPending && (
          <>
            {operations.create && !canEdit && (
              <Button variant="outline" size="sm" onClick={() => open({ kind: 'new' })}>
                {operations.create.summary ?? t.create}
              </Button>
            )}
            {object && canEdit && <Button size="sm" onClick={() => open({ kind: 'edit' })}>{t.editRecord}</Button>}
            {operations.delete && (
              <Button variant="destructive" size="sm" onClick={startDelete}>
                {t.deleteRecord}
              </Button>
            )}
          </>
        )}
      </PageBar>

      {isMissing && createRole ? (
        <>
          {head}
          <Empty className="flex-none rounded-none border-t border-solid py-20">
            <EmptyHeader>
              <EmptyMedia variant="icon">
                <InboxIcon />
              </EmptyMedia>
              <EmptyTitle>{t.objectMissing(title)}</EmptyTitle>
              <EmptyDescription>{t.objectMissingHint}</EmptyDescription>
            </EmptyHeader>
            <EmptyContent>
              <Button onClick={() => open({ kind: 'new' })}>{t.create}</Button>
            </EmptyContent>
          </Empty>
        </>
      ) : read.error ? (
        <>
          {head}
          <div className="px-4 @4xl/admin:px-5">
            <RequestError error={read.error} onRetry={() => void read.refetch()} />
          </div>
        </>
      ) : read.isPending ? (
        <>
          {head}
          <RecordSkeleton />
        </>
      ) : arranged ? (
        <RecordView arranged={arranged} label={title} head={head} related={related} />
      ) : (
        <>
          {head}
          <section aria-label={title} className="flex flex-col gap-6 px-4 pb-6 @4xl/admin:px-5">
            <p className="text-muted-foreground">{t.notDescribed}</p>
            <FullValue value={read.data} schema={{}} />
            {related}
          </section>
        </>
      )}

      {panel?.kind === 'new' && createRole && <CreatePanel resource={resource} role={createRole} page={address} onClose={close} />}
      {object && panel?.kind === 'edit' && canEdit && <EditPanel resource={resource} page={address} record={object} name={title} onClose={close} />}
      <ActionPanels resource={resource} actions={resource.actions} page={address} name="" title={title} />
      {panel?.kind === 'delete' && takesValues(operations.delete) && <DeletePanel resource={resource} page={address} name={title} onDeleted={close} onClose={close} />}
      {isDeleting && <DeleteDialog resource={resource} page={address} name={title} onDeleted={() => setIsDeleting(false)} onClose={() => setIsDeleting(false)} />}
    </div>
  );
}

function objectOf(data: unknown): Raw | undefined {
  if (data === null) return {};
  return typeof data === 'object' && !Array.isArray(data) ? (data as Raw) : undefined;
}
