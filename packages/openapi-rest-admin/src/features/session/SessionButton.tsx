import { useEffect } from 'react';
import { LogInIcon, LogOutIcon, UserRoundIcon } from 'lucide-react';
import { useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '~/shared/ui/dropdown-menu';
import { useToastManager } from '~/shared/ui/toast';
import { useAuth } from './AuthContext';
import { SESSION_EXPIRED } from './AuthService';

export function SessionButton({ returnTo }: { returnTo: string }) {
  const t = useText();
  const { auth, state } = useAuth();
  const { connection } = useApi();
  const toasts = useToastManager();
  const hasExpired = state.status === 'signed-out' && state.error === SESSION_EXPIRED;

  useEffect(() => {
    if (hasExpired) toasts.add({ type: 'warning', title: t.sessionExpired });
  }, [hasExpired]);

  if (!auth.isConfigured) return null;

  const report = (error: unknown) => void toasts.add({ type: 'error', title: t.signInFailed, description: (error as Error).message });

  if (state.status === 'signed-in') {
    const { name, preferred_username: username, email, sub } = state.user.profile;
    return (
      <DropdownMenu>
        <DropdownMenuTrigger render={<Button variant="ghost" className="max-w-48" />}>
          <UserRoundIcon data-icon="inline-start" />
          <span className="truncate">{name ?? username ?? email ?? sub}</span>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => void auth.signOut().catch(report).finally(() => connection.changed())}>
            <LogOutIcon />
            {t.signOut}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  const signIn = () => {
    const { origin } = connection;
    if (!origin) return void toasts.add({ type: 'warning', title: t.chooseServerToSignIn });
    auth.signIn({ apiOrigin: origin, server: connection.selected, returnTo }).catch(report);
  };
  return (
    <Button variant="outline" onClick={signIn}>
      <LogInIcon data-icon="inline-start" />
      {t.signIn}
    </Button>
  );
}
