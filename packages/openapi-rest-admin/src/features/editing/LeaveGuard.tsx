import { type RefObject, useCallback, useEffect } from 'react';
import { useBlocker } from 'react-router';
import { useText } from '~/shared/lib/language';
import { Confirm } from '~/shared/ui/confirm';

interface LeaveGuardProps {
  hasChanges: RefObject<boolean>;
  question?: string;
  hint?: string;
  leave?: string;
  stay?: string;
}

export function LeaveGuard({ hasChanges, question, hint, leave, stay }: LeaveGuardProps) {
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
      title={question ?? t.discardQuestion}
      description={hint ?? t.discardHint}
      confirm={leave ?? t.discard}
      cancel={stay ?? t.keepEditing}
      isDestructive
      onConfirm={() => blocker.proceed?.()}
      onCancel={() => blocker.reset?.()}
    />
  );
}
