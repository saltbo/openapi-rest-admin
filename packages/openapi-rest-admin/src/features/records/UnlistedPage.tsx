import { PlusIcon } from 'lucide-react';
import { Link } from 'react-router';
import { ActionPanel, CreatePanel, usePanel } from '~/features/editing';
import { recordPageOf, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { ActionButtons } from './ActionButtons';
import { Heading } from './Heading';
import { OpenRecord } from './OpenRecord';

export function UnlistedPage({ resource, address }: { resource: Resource; address: string }) {
  const t = useText();
  const { pageOf, openedRecords } = useApi();
  const { panel, open, close } = usePanel();
  const opened = openedRecords.of(address);
  const actions = resource.actions.filter((action) => !action.onRecord);
  const action = panel?.kind === 'action' && actions.find(({ name }) => name === panel.action);
  return (
    <div className="flex flex-col gap-5">
      <Heading resource={resource} address={address} title={resource.title} detail={decodeURI(address)}>
        <ActionButtons actions={actions} />
        {resource.operations.create && (
          <Button onClick={() => open({ kind: 'new' })}>
            <PlusIcon data-icon="inline-start" />
            {t.newRecord}
          </Button>
        )}
      </Heading>
      <section aria-label={t.whichRecord} className="flex max-w-xl flex-col gap-5">
        <div>
          <h2 className="text-base font-medium">{t.whichRecord}</h2>
          <p className="text-muted-foreground">{t.whichRecordHint}</p>
        </div>
        <OpenRecord resource={resource} address={address} />
      </section>
      {opened.length > 0 && (
        <section aria-label={t.openedBefore} className="flex max-w-xl flex-col gap-1">
          <h2 className="text-base font-medium">{t.openedBefore}</h2>
          <p className="text-muted-foreground">{t.openedBeforeHint}</p>
          <ul>
            {opened.map((record) => (
              <li key={record} className="border-b">
                <Link to={pageOf(recordPageOf(resource, address, record))} className="block py-2 font-medium wrap-anywhere hover:text-primary">
                  {record}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {panel?.kind === 'new' && resource.operations.create && <CreatePanel resource={resource} page={address} onClose={close} />}
      {action && <ActionPanel resource={resource} action={action} page={address} name="" onClose={close} />}
    </div>
  );
}
