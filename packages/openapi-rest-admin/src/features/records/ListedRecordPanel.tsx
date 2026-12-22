import { useState } from 'react';
import { RequestError } from '~/features/connection';
import { ActionPanel, DeletePanel, EditPanel, type PanelAddress } from '~/features/editing';
import { recordPageOf, type Resource } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Panel } from '~/shared/ui/panel';
import { Spinner } from '~/shared/ui/spinner';
import { identifierText } from './abilities';
import { useRecord } from './useRecord';

type Raw = Record<string, unknown>;

interface ListedRecordPanelProps {
  resource: Resource;
  page: string;
  panel: PanelAddress;
  listed: Raw[] | undefined;
  onClose: () => void;
}

export function ListedRecordPanel({ resource, page, panel, listed, onClose }: ListedRecordPanelProps) {
  const t = useText();
  const { record: id = '' } = panel;
  const canRead = resource.recordAddress !== null && resource.recordAt !== null;
  const read = useRecord(resource, canRead ? recordPageOf(resource, page, id) : null);
  const found = (canRead ? read.data : listed?.find((candidate) => identifierText(resource, candidate) === id)) as Raw | undefined;
  const [lastFound, setLastFound] = useState(found);
  if (found && found !== lastFound) setLastFound(found);
  const record = found ?? lastFound;
  const action = panel.kind === 'action' && resource.actions.find((candidate) => candidate.name === panel.action);

  if (record && action) return <ActionPanel resource={resource} action={action} page={page} record={record} name={id} onClose={onClose} />;
  if (record && panel.kind === 'edit') return <EditPanel resource={resource} page={page} record={record} name={id} onClose={onClose} />;
  if (record && panel.kind === 'delete') return <DeletePanel resource={resource} page={page} record={record} name={id} onDeleted={onClose} onClose={onClose} />;
  return (
    <Panel title={id} isOpen onClose={onClose}>
      {read.error ? (
        <RequestError error={read.error} onRetry={() => void read.refetch()} />
      ) : !canRead && listed ? (
        <p>{t.recordNotOnPage}</p>
      ) : (
        <Spinner aria-label={t.loading} />
      )}
    </Panel>
  );
}
