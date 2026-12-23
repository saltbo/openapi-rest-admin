import { KeyRoundIcon, ServerIcon } from 'lucide-react';
import { useText } from '~/shared/lib/language';
import { useApi } from '~/shared/api';
import { Button } from '~/shared/ui/button';
import { Panel } from '~/shared/ui/panel';
import { useState } from 'react';
import { ConnectionSettings } from './ConnectionSettings';

export function ConnectionButton({ isCompact = false }: { isCompact?: boolean }) {
  const t = useText();
  const { connection } = useApi();
  const title = connection.asksForCredentials ? t.connection : t.server;
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button size="sm" className={isCompact ? 'text-muted-foreground hover:bg-background/60' : undefined} variant={isCompact ? 'ghost' : 'outline'} onClick={() => setIsOpen(true)}>
        {connection.asksForCredentials ? <KeyRoundIcon data-icon="inline-start" /> : <ServerIcon data-icon="inline-start" />}
        <span className={isCompact ? 'sr-only @4xl/admin:not-sr-only' : undefined}>{title}</span>
      </Button>
      <Panel title={title} isOpen={isOpen} onClose={() => setIsOpen(false)}>
        <ConnectionSettings />
      </Panel>
    </>
  );
}
