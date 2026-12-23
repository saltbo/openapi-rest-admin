import { useEffect, useState } from 'react';
import { Trash2Icon } from 'lucide-react';
import { useNavigate } from 'react-router';
import { ActionButtons, ActionPanels } from '~/features/actions';
import { RequestError } from '~/features/connection';
import { DeleteDialog, DeletePanel, EditPanel, editRoleOf, takesValues, usePanel } from '~/features/editing';
import { openedRecordOf, PathParamResolver, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { actionsOnRecord } from './abilities';
import { factsOf, nameOf, shownFields } from './fields';
import { FullValue } from './FieldValue';
import { RecordDetails } from './RecordDetails';
import { DetailSheet, DetailSkeleton } from './DetailSheet';
import { Heading } from './Heading';
import { RelatedTabs } from './RelatedResources';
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
    <>
      <RelatedTabs
        resource={resource}
        address={address}
        first={t.details}
        heading={(tabs) => (
          <Heading
            resource={resource}
            address={address}
            showsRecord
            title={title ?? id}
            identifier={title && title !== id ? id : undefined}
            facts={record && factsOf(resource, record)}
            tabs={read.error ? undefined : tabs}
          >
            {read.isSuccess && <ActionButtons actions={actions} />}
            {record && (
              <>
                {canEdit && <Button onClick={() => open({ kind: 'edit' })}>{t.editRecord}</Button>}
                {operations.delete && (
                  <Button variant="ghost" className="text-destructive hover:bg-destructive/10 hover:text-destructive" onClick={startDelete}>
                    <Trash2Icon data-icon="inline-start" />
                    {t.deleteRecord}
                  </Button>
                )}
              </>
            )}
          </Heading>
        )}
      >
        {read.error ? (
          <RequestError error={read.error} onRetry={() => void read.refetch()} />
        ) : read.isPending ? (
          <DetailSkeleton />
        ) : (
          <DetailSheet label={resource.title}>
            {record ? (
              <RecordDetails record={record} fields={shownFields(resource, record)} schema={resource.schema} />
            ) : (
              <>
                <p className="mb-4 text-muted-foreground">{t.notDescribed}</p>
                <FullValue value={read.data} schema={{}} />
              </>
            )}
          </DetailSheet>
        )}
      </RelatedTabs>

      {record && panel?.kind === 'edit' && canEdit && <EditPanel resource={resource} page={address} record={record} name={title ?? id} onClose={close} />}
      {read.data !== undefined && <ActionPanels resource={resource} actions={actions} page={address} record={record} name={title ?? id} title={title ?? id} />}
      {record && panel?.kind === 'delete' && takesValues(operations.delete) && <DeletePanel resource={resource} page={address} record={record} name={title ?? id} onDeleted={leave} onClose={close} />}
      {isDeleting && <DeleteDialog resource={resource} page={address} record={record} name={title ?? id} onDeleted={leave} onClose={() => setIsDeleting(false)} />}
    </>
  );
}
