import { useState } from 'react';
import { useNavigate } from 'react-router';
import { RequestError } from '~/features/connection';
import { ActionPanel, DeleteDialog, EditPanel, usePanel } from '~/features/editing';
import { PathParamResolver, recordParametersOf, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { titleOf } from '~/shared/lib/names';
import { Button } from '~/shared/ui/button';
import { Skeleton } from '~/shared/ui/skeleton';
import { can, canEdit, recordActionsOf } from './abilities';
import { nameOf } from './fields';
import { FullValue, RecordFields } from './FieldValue';
import { Heading } from './Heading';
import { RelatedResources } from './RelatedResources';
import { useRecord } from './useRecord';

type Raw = Record<string, unknown>;

export function RecordPage({ resource, address }: { resource: Resource; address: string }) {
  const t = useText();
  const navigate = useNavigate();
  const { pageOf } = useApi();
  const { panel, open, close } = usePanel();
  const [isDeleting, setIsDeleting] = useState(false);
  const read = useRecord(resource, address);

  const values = PathParamResolver.extractPathParams(address, resource.recordAddress!);
  const id = values[recordParametersOf(resource.id, resource.recordAddress!)[0]];
  const isRecord = resource.recordAt !== null && typeof read.data === 'object' && read.data !== null && !Array.isArray(read.data);
  const record = isRecord ? (read.data as Raw) : undefined;
  const title = record && nameOf(resource, record);
  const action = panel?.kind === 'action' ? recordActionsOf(resource).find((candidate) => candidate.name === panel.action) : undefined;
  const leave = () => void navigate(pageOf(PathParamResolver.buildPath(resource.id, PathParamResolver.extractPathParams(address, resource.id))), { replace: true });

  return (
    <div className="flex flex-col gap-6">
      <Heading resource={resource} address={address} showsRecord title={title ?? id} detail={title && title !== id ? id : undefined}>
        {record && (
          <>
            {recordActionsOf(resource).map((candidate) => (
              <Button key={candidate.name} variant="outline" onClick={() => open({ kind: 'action', action: candidate.name })}>
                {candidate.title}
              </Button>
            ))}
            {canEdit(resource) && <Button onClick={() => open({ kind: 'edit' })}>{t.editRecord}</Button>}
            {can(resource, 'delete') && (
              <Button variant="destructive" onClick={() => setIsDeleting(true)}>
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
        <section aria-label={titleOf(resource.name)} className="@container max-w-4xl">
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

      {record && panel?.kind === 'edit' && canEdit(resource) && <EditPanel resource={resource} page={address} record={record} name={title ?? id} onClose={close} />}
      {record && action && <ActionPanel resource={resource} action={action} page={address} record={record} name={title ?? id} onClose={close} />}
      {isDeleting && (
        <DeleteDialog resource={resource} page={address} record={record} name={title ?? id} onDeleted={leave} onClose={() => setIsDeleting(false)} />
      )}
    </div>
  );
}

function shownFields({ fields, hiddenFields }: Resource, record: Raw) {
  const known = [...fields.map((field) => field.name), ...hiddenFields];
  const others = Object.keys(record).filter((name) => !known.includes(name));
  return [...fields.filter(({ name }) => name in record), ...others.map((name) => ({ name, schema: {}, required: false }))];
}
