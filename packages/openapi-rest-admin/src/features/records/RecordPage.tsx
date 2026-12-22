import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { RequestError } from '~/features/connection';
import { ActionPanel, DeleteDialog, DeletePanel, EditPanel, editRoleOf, takesValues, usePanel } from '~/features/editing';
import { openedRecordOf, PathParamResolver, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Skeleton } from '~/shared/ui/skeleton';
import { actionsOnRecord } from './abilities';
import { ActionButtons } from './ActionButtons';
import { nameOf, shownFields } from './fields';
import { FullValue, RecordFields } from './FieldValue';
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
  const action = panel?.kind === 'action' ? actions.find((candidate) => candidate.name === panel.action) : undefined;
  const startDelete = () => (takesValues(operations.delete) ? open({ kind: 'delete' }) : setIsDeleting(true));
  const leave = () => {
    openedRecords.forget(home, id);
    void navigate(pageOf(home), { replace: true });
  };

  return (
    <div className="flex flex-col gap-6">
      <Heading resource={resource} address={address} showsRecord title={title ?? id} detail={title && title !== id ? id : undefined}>
        {record && (
          <>
            <ActionButtons actions={actions} />
            {canEdit && <Button onClick={() => open({ kind: 'edit' })}>{t.editRecord}</Button>}
            {operations.delete && (
              <Button variant="destructive" onClick={startDelete}>
                {t.deleteRecord}
              </Button>
            )}
          </>
        )}
      </Heading>

      {read.error ? (
        <RequestError error={read.error} onRetry={() => void read.refetch()} />
      ) : read.isPending ? (
        <div role="status" aria-label={t.loading} className="flex max-w-3xl flex-col gap-4">
          {Array.from({ length: 5 }, (_, index) => (
            <Skeleton key={index} className="h-5" />
          ))}
        </div>
      ) : (
        <section aria-label={resource.title} className="@container max-w-4xl">
          {record ? (
            <RecordFields record={record} fields={shownFields(resource, record)} schema={resource.schema} />
          ) : (
            <>
              <p className="mb-4 text-muted-foreground">{t.notDescribed}</p>
              <FullValue value={read.data} schema={{}} />
            </>
          )}
        </section>
      )}
      {!read.error && <RelatedResources resource={resource} address={address} />}

      {record && panel?.kind === 'edit' && canEdit && <EditPanel resource={resource} page={address} record={record} name={title ?? id} onClose={close} />}
      {record && action && <ActionPanel resource={resource} action={action} page={address} record={record} name={title ?? id} onClose={close} />}
      {record && panel?.kind === 'delete' && takesValues(operations.delete) && (
        <DeletePanel resource={resource} page={address} record={record} name={title ?? id} onDeleted={leave} onClose={close} />
      )}
      {isDeleting && (
        <DeleteDialog resource={resource} page={address} record={record} name={title ?? id} onDeleted={leave} onClose={() => setIsDeleting(false)} />
      )}
    </div>
  );
}
