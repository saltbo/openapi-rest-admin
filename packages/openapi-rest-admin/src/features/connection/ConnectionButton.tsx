import { KeyRoundIcon } from 'lucide-react';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Panel } from '~/shared/ui/panel';
import { useState } from 'react';
import { ConnectionSettings } from './ConnectionSettings';

export function ConnectionButton({ isCompact = false }: { isCompact?: boolean }) {
  const t = useText();
  const [isOpen, setIsOpen] = useState(false);
  return (
    <>
      <Button variant={isCompact ? 'ghost' : 'outline'} onClick={() => setIsOpen(true)}>
        <KeyRoundIcon data-icon="inline-start" />
        <span className={isCompact ? 'sr-only @4xl/admin:not-sr-only' : undefined}>{t.connection}</span>
      </Button>
      <Panel title={t.connection} isOpen={isOpen} onClose={() => setIsOpen(false)}>
        <ConnectionSettings />
      </Panel>
    </>
  );
}
