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
      <dl className="grid w-full grid-cols-1 gap-x-8 gap-y-4 sm:grid-cols-2">
        {facts.map(([name, value]) => (
          <div key={name} className="flex min-w-0 flex-col gap-0.5">
            <dt className="text-xs font-medium text-muted-foreground">{name}</dt>
            <dd className="wrap-anywhere">{value}</dd>
          </div>
        ))}
      </dl>
      <p>{server && !isSimulated ? t.sharedReal(server) : t.sharedSimulated}</p>
      <Button onClick={onOpen}>{t.openAdmin}</Button>
    </div>
  );
}
