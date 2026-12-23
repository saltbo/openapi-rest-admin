import { useEffect } from 'react';
import { LogInIcon, LogOutIcon, UserRoundIcon } from 'lucide-react';
import type { ApiConnection } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '~/shared/ui/dropdown-menu';
import { useToastManager } from '~/shared/ui/toast';
import { useAuth } from './AuthContext';
import { SESSION_EXPIRED, StorageBlockedError } from './AuthService';

interface SessionButtonProps {
  returnTo: string;
  isOffered?: boolean;
  chosenFor?: ApiConnection;
}

export function SessionButton({ returnTo, isOffered = true, chosenFor }: SessionButtonProps) {
  const t = useText();
  const { auth, state } = useAuth();
  const toasts = useToastManager();
  const hasExpired = state.status === 'signed-out' && state.error === SESSION_EXPIRED;

  useEffect(() => {
    if (hasExpired) toasts.add({ type: 'warning', title: t.sessionExpired });
  }, [hasExpired]);

  if (!auth.isConfigured) return null;

  const report = (error: unknown) => void toasts.add({ type: 'error', title: t.signInFailed, description: error instanceof StorageBlockedError ? t.signInNeedsStorage : (error as Error).message });

  if (state.status === 'signed-in') {
    const { name, preferred_username: username, email, sub } = state.user.profile;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" size="sm" className="max-w-48 hover:bg-background/60 aria-expanded:bg-background" />}>
          <UserRoundIcon data-icon="inline-start" />
          <span className="sr-only truncate @4xl/admin:not-sr-only">{name ?? username ?? email ?? sub}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => void auth.signOut().catch(report)}>
            <LogOutIcon />
            {t.signOut}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  if (!isOffered) return null;

  const signIn = () => {
    if (chosenFor && !chosenFor.origin) return void toasts.add({ type: 'warning', title: t.chooseServerToSignIn });
    const target = chosenFor ? { returnTo, apiOrigin: chosenFor.origin, server: chosenFor.selected } : { returnTo };
    auth.signIn(target).catch(report);
  };
  return (
    <Button variant="outline" size="sm" onClick={signIn}>
      <LogInIcon data-icon="inline-start" />
      {t.signIn}
    </Button>
  );
}
