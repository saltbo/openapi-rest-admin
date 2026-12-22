import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import type { Trial } from './trial';

export function SharedTrial({ trial, onOpen }: { trial: Trial; onOpen: () => void }) {
  const t = useText();
  const { document, adapter, server, isSimulated } = trial;
  const facts = [
    [t.sharedDocument, 'url' in document ? document.url : t.sharedDocumentInLink],
    [t.adapter, adapter ? t.sharedAdapter : t.noAdapter],
    [t.records, isSimulated ? t.simulated : t.real],
    ...(server && !isSimulated ? [[t.server, server]] : []),
  ];
  return (
    <div className="flex flex-col items-start gap-6">
      <dl className="grid w-full grid-cols-1 sm:grid-cols-[9rem_minmax(0,1fr)]">
        {facts.map(([name, value]) => (
          <div key={name} className="contents">
            <dt className="border-t pt-2.5 text-muted-foreground sm:pb-2.5">{name}</dt>
            <dd className="pb-2.5 wrap-anywhere sm:border-t sm:pt-2.5">{value}</dd>
          </div>
        ))}
      </dl>
      <p>{server && !isSimulated ? t.sharedReal(server) : t.sharedSimulated}</p>
      <Button onClick={onOpen}>{t.openAdmin}</Button>
    </div>
  );
}
