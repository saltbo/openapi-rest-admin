import { useMemo, useState } from 'react';
import { useSearchParams } from 'react-router';
import { ActionButtons, ActionPanels } from '~/features/actions';
import { RequestError } from '~/features/connection';
import { CreatePanel, DeleteDialog, DeletePanel, EditPanel, editRoleOf, takesValues, usePanel } from '~/features/editing';
import { ApiError, readOptionsOf, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from '~/shared/ui/empty';
import { Skeleton } from '~/shared/ui/skeleton';
import { shownFields } from './fields';
import { FullValue, RecordFields } from './FieldValue';
import { Filters } from './Filters';
import { Halves, ToRelated } from './Halves';
import { Heading } from './Heading';
import { queryOf, readListState, writeListState } from './listState';
import { RelatedResources } from './RelatedResources';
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
  const startDelete = () => (takesValues(operations.delete) ? open({ kind: 'delete' }) : setIsDeleting(true));

  return (
    <div className="flex flex-1 flex-col">
      <Heading resource={resource} address={address} title={title} detail={decodeURI(address)}>
        {!read.error && resource.children.length > 0 && <ToRelated resource={resource} />}
        {(read.isSuccess || isMissing) && <ActionButtons actions={resource.actions} />}
        {!read.error && !read.isPending && (
          <>
            {operations.create && !canEdit && (
              <Button variant="outline" onClick={() => open({ kind: 'new' })}>
                {operations.create.summary ?? t.create}
              </Button>
            )}
            {object && canEdit && <Button onClick={() => open({ kind: 'edit' })}>{t.editRecord}</Button>}
            {operations.delete && (
              <Button variant="destructive" onClick={startDelete}>
                {t.deleteRecord}
              </Button>
            )}
          </>
        )}
      </Heading>
      <Filters
        name={title}
        label={t.options}
        hint={t.optionsHint}
        options={options}
        state={state}
        onChange={(changed) => setParams(writeListState(params, { ...state, ...changed }, connection.securitySchemes))}
      />

      <Halves aside={!read.error && resource.children.length > 0 && <RelatedResources resource={resource} address={address} />}>
      {isMissing && createRole ? (
        <Empty className="py-16">
          <EmptyHeader>
            <EmptyTitle className="text-base font-semibold">{t.objectMissing(title)}</EmptyTitle>
            <EmptyDescription>{t.objectMissingHint}</EmptyDescription>
          </EmptyHeader>
          <EmptyContent>
            <Button onClick={() => open({ kind: 'new' })}>{t.create}</Button>
          </EmptyContent>
        </Empty>
      ) : read.error ? (
        <div className="p-4">
          <RequestError error={read.error} onRetry={() => void read.refetch()} />
        </div>
      ) : read.isPending ? (
        <div role="status" aria-label={t.loading} className="flex max-w-3xl flex-col gap-4 p-4">
          {Array.from({ length: 8 }, (_, index) => (
            <Skeleton key={index} className="h-4" />
          ))}
        </div>
      ) : (
        <section aria-label={title} className="@container">
          {object ? (
            <ObjectFields resource={resource} object={object} />
          ) : (
            <div className="flex flex-col gap-4 p-4">
              <p className="text-muted-foreground">{t.notDescribed}</p>
              <FullValue value={read.data} schema={{}} />
            </div>
          )}
        </section>
      )}
      </Halves>

      {panel?.kind === 'new' && createRole && <CreatePanel resource={resource} role={createRole} page={address} onClose={close} />}
      {object && panel?.kind === 'edit' && canEdit && <EditPanel resource={resource} page={address} record={object} name={title} onClose={close} />}
      <ActionPanels resource={resource} actions={resource.actions} page={address} name="" title={title} />
      {panel?.kind === 'delete' && takesValues(operations.delete) && <DeletePanel resource={resource} page={address} name={title} onDeleted={close} onClose={close} />}
      {isDeleting && <DeleteDialog resource={resource} page={address} name={title} onDeleted={() => setIsDeleting(false)} onClose={() => setIsDeleting(false)} />}
    </div>
  );
}

function ObjectFields({ resource, object }: { resource: Resource; object: Raw }) {
  const t = useText();
  const fields = shownFields(resource, object);
  if (fields.length === 0) return <p className="p-4 text-muted-foreground">{t.empty}</p>;
  return <RecordFields record={object} fields={fields} schema={resource.schema} />;
}

function objectOf(data: unknown): Raw | undefined {
  if (data === null) return {};
  return typeof data === 'object' && !Array.isArray(data) ? (data as Raw) : undefined;
}
