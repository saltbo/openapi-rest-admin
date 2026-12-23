import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router';
import { ActionButtons, ActionPanels } from '~/features/actions';
import { RequestError } from '~/features/connection';
import { DeleteDialog, DeletePanel, EditPanel, editRoleOf, takesValues, usePanel } from '~/features/editing';
import { openedRecordOf, PathParamResolver, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { actionsOnRecord } from './abilities';
import { arrangeRecord } from './arrangeRecord';
import { nameOf, namingFieldOf, shownFields } from './fields';
import { FullValue } from './FieldValue';
import { PageBar, PageTitle } from './Heading';
import { RecordView } from './RecordView';
import { RelatedResources } from './RelatedResources';
import { RecordSkeleton } from './TableSkeleton';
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
  const arranged = record && arrangeRecord(record, shownFields(resource, record), resource.schema, namingFieldOf(resource, record), true);
  const head = <PageTitle title={title ?? id} detail={title && title !== id ? id : undefined} states={arranged?.states} />;
  const related = resource.children.length > 0 ? <RelatedResources resource={resource} address={address} /> : undefined;
  const startDelete = () => (takesValues(operations.delete) ? open({ kind: 'delete' }) : setIsDeleting(true));
  const leave = () => {
    openedRecords.forget(home, id);
    void navigate(pageOf(home), { replace: true });
  };

  return (
    <div className="flex flex-1 flex-col">
      <PageBar resource={resource} address={address} showsRecord>
        {read.isSuccess && <ActionButtons actions={actions} />}
        {record && (
          <>
            {canEdit && <Button size="sm" onClick={() => open({ kind: 'edit' })}>{t.editRecord}</Button>}
            {operations.delete && (
              <Button variant="destructive" size="sm" onClick={startDelete}>
                {t.deleteRecord}
              </Button>
            )}
          </>
        )}
      </PageBar>

      {read.error ? (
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
        <RecordView arranged={arranged} label={resource.title} head={head} related={related} />
      ) : (
        <>
          {head}
          <section aria-label={resource.title} className="flex flex-col gap-6 px-4 pb-6 @4xl/admin:px-5">
            <p className="text-muted-foreground">{t.notDescribed}</p>
            <FullValue value={read.data} schema={{}} />
            {related}
          </section>
        </>
      )}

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
