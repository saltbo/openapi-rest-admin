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
    <div className="flex flex-col gap-5">
      <Heading resource={resource} address={address} title={resource.title}>
        <ActionButtons actions={actions} />
        {resource.operations.create && (
          <Button onClick={() => open({ kind: 'new' })}>
            <PlusIcon data-icon="inline-start" />
            {t.newRecord}
          </Button>
        )}
      </Heading>
      <section aria-label={t.whichRecord} className="flex max-w-2xl flex-col gap-5 rounded-2xl bg-background p-4 shadow-sheet @4xl/admin:p-7">
        <div>
          <h2 className="text-lg font-semibold">{t.whichRecord}</h2>
          <p className="text-muted-foreground">{t.whichRecordHint}</p>
        </div>
        <OpenRecord resource={resource} address={address} />
      </section>
      {opened.length > 0 && (
        <section aria-label={t.openedBefore} className="flex max-w-2xl flex-col gap-1 rounded-2xl bg-background p-4 shadow-sheet @4xl/admin:p-7">
          <h2 className="text-lg font-semibold">{t.openedBefore}</h2>
          <p className="text-muted-foreground">{t.openedBeforeHint}</p>
          <ul className="-mx-3 pt-2">
            {opened.map((record) => (
              <li key={record}>
                <Link to={pageOf(recordPageOf(resource, address, record))} className="block rounded-lg px-3 py-2 font-medium wrap-anywhere outline-none hover:bg-wash hover:text-wash-foreground focus-visible:ring-3 focus-visible:ring-ring">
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
