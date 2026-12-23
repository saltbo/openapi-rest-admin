import { PlusIcon } from 'lucide-react';
import { Link } from 'react-router';
import { ActionButtons, ActionPanels } from '~/features/actions';
import { CreatePanel, usePanel } from '~/features/editing';
import { recordPageOf, type Resource, useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Heading } from './Heading';
import { OpenRecord } from './OpenRecord';

export function UnlistedPage({ resource, address }: { resource: Resource; address: string }) {
  const t = useText();
  const { pageOf, openedRecords } = useApi();
  const { panel, open, close } = usePanel();
  const opened = openedRecords.of(address);
  const actions = resource.actions.filter((action) => !action.onRecord);
  return (
    <div className="flex flex-col">
      <Heading resource={resource} address={address} title={resource.title} detail={decodeURI(address)}>
        <ActionButtons actions={actions} />
        {resource.operations.create && (
          <Button onClick={() => open({ kind: 'new' })}>
            <PlusIcon data-icon="inline-start" />
            {t.newRecord}
          </Button>
        )}
      </Heading>
      <section aria-label={t.whichRecord} className="flex max-w-xl flex-col gap-4 p-4">
        <div>
          <h2 className="text-base font-semibold">{t.whichRecord}</h2>
          <p className="text-muted-foreground">{t.whichRecordHint}</p>
        </div>
        <OpenRecord resource={resource} address={address} />
      </section>
      {opened.length > 0 && (
        <section aria-label={t.openedBefore} className="flex max-w-xl flex-col gap-1 p-4">
          <h2 className="text-base font-semibold">{t.openedBefore}</h2>
          <p className="text-muted-foreground">{t.openedBeforeHint}</p>
          <ul className="mt-2 border-t">
            {opened.map((record) => (
              <li key={record} className="border-b">
                <Link to={pageOf(recordPageOf(resource, address, record))} className="block px-1 py-2 font-mono text-xs font-semibold wrap-anywhere outline-none hover:bg-accent focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset">
                  {record}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
      {panel?.kind === 'new' && resource.operations.create && <CreatePanel resource={resource} page={address} onClose={close} />}
      <ActionPanels resource={resource} actions={actions} page={address} name="" title={resource.title} />
    </div>
  );
}
