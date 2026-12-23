import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { ActionButtons, ActionPanels } from '~/features/actions';
import { RequestError } from '~/features/connection';
import { DeleteDialog, DeletePanel, EditPanel, editRoleOf, takesValues, usePanel } from '~/features/editing';
import { openedRecordOf, PathParamResolver, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Skeleton } from '~/shared/ui/skeleton';
import { actionsOnRecord } from './abilities';
import { nameOf, shownFields } from './fields';
import { FullValue, RecordFields } from './FieldValue';
import { Halves, ToRelated } from './Halves';
import { Heading } from './Heading';
import { RelatedResources } from './RelatedResources';
import { useRecord } from './useRecord';

type Raw = Record<string, unknown>;

export function RecordPage({ resource, address }: { resource: Resource; address: string }) {
  const t = useText();
  const navigate = useNavigate();
  const { pageOf, openedRecords } = useApi();
  const { panel, open, close } = usePanel();
  const [isDeleting, setIsDeleting] = useState(false);
  const read = useRecord(resource, address);

  const id = openedRecordOf(resource, address)!;
  const home = PathParamResolver.buildPath(resource.id, PathParamResolver.extractPathParams(address, resource.id));
  const { operations } = resource;
  const actions = actionsOnRecord(resource);
  const canEdit = operations[editRoleOf(resource)] !== undefined;
  useEffect(() => {
    if (read.isSuccess) openedRecords.add(home, id);
  }, [read.isSuccess, openedRecords, home, id]);
  const isRecord = resource.recordAt !== null && typeof read.data === 'object' && read.data !== null && !Array.isArray(read.data);
  const record = isRecord ? (read.data as Raw) : undefined;
  const title = record && nameOf(resource, record);
  const startDelete = () => (takesValues(operations.delete) ? open({ kind: 'delete' }) : setIsDeleting(true));
  const leave = () => {
    openedRecords.forget(home, id);
    void navigate(pageOf(home), { replace: true });
  };

  return (
    <div className="flex flex-1 flex-col">
      <Heading resource={resource} address={address} showsRecord title={title ?? id} detail={title && title !== id ? id : undefined}>
        {!read.error && resource.children.length > 0 && <ToRelated resource={resource} />}
        {read.isSuccess && <ActionButtons actions={actions} />}
        {record && (
          <>
            {canEdit && <Button onClick={() => open({ kind: 'edit' })}>{t.editRecord}</Button>}
            {operations.delete && (
              <Button variant="destructive" onClick={startDelete}>
                {t.deleteRecord}
              </Button>
            )}
          </>
        )}
      </Heading>

      <Halves
        aside={!read.error && resource.children.length > 0 && <RelatedResources resource={resource} address={address} />}
      >
      {read.error ? (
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
        <section aria-label={resource.title} className="@container">
          {record ? (
            <RecordFields record={record} fields={shownFields(resource, record)} schema={resource.schema} />
          ) : (
            <div className="flex flex-col gap-4 p-4">
              <p className="text-muted-foreground">{t.notDescribed}</p>
              <FullValue value={read.data} schema={{}} />
            </div>
          )}
        </section>
      )}
      </Halves>

      {record && panel?.kind === 'edit' && canEdit && <EditPanel resource={resource} page={address} record={record} name={title ?? id} onClose={close} />}
      {read.data !== undefined && <ActionPanels resource={resource} actions={actions} page={address} record={record} name={title ?? id} title={title ?? id} />}
      {record && panel?.kind === 'delete' && takesValues(operations.delete) && (
        <DeletePanel resource={resource} page={address} record={record} name={title ?? id} onDeleted={leave} onClose={close} />
      )}
      {isDeleting && (
        <DeleteDialog resource={resource} page={address} record={record} name={title ?? id} onDeleted={leave} onClose={() => setIsDeleting(false)} />
      )}
    </div>
  );
}
