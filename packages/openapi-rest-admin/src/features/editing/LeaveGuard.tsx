import { type RefObject, useCallback, useEffect } from 'react';
import { useBlocker } from 'react-router';
import { useText } from '~/shared/lib/language';
import { Confirm } from '~/shared/ui/confirm';

export function LeaveGuard({ hasChanges }: { hasChanges: RefObject<boolean> }) {
  const t = useText();
  const blocker = useBlocker(useCallback(() => hasChanges.current, [hasChanges]));

  useEffect(() => {
    const warn = (event: BeforeUnloadEvent) => {
      if (hasChanges.current) event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [hasChanges]);

  return (
    <Confirm
      isOpen={blocker.state === 'blocked'}
      title={t.discardQuestion}
      description={t.discardHint}
      confirm={t.discard}
      cancel={t.keepEditing}
      isDestructive
      onConfirm={() => blocker.proceed?.()}
      onCancel={() => blocker.reset?.()}
    />
  );
}
