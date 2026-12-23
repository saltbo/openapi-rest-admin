import { cn } from 'cn';
import type { ReactNode } from 'react';
import { useLocation } from 'react-router';
import { PreferencesMenu } from '~/features/preferences';
import { SessionButton } from '~/features/session';
import type { ApiConnection } from '~/shared/api';

interface HeaderProps {
  lead: ReactNode;
  tools?: ReactNode;
  isOfService: boolean;
  offersSignIn?: boolean;
  signInFor?: ApiConnection;
}

export function Header({ lead, tools, isOfService, offersSignIn, signInFor }: HeaderProps) {
  const { pathname, search, hash } = useLocation();
  return (
    <header
      data-band={isOfService || undefined}
      className={cn('sticky top-0 z-20 flex h-(--header) items-center gap-1 px-3 @4xl/admin:px-5', isOfService ? 'bg-band' : 'bg-ground')}
    >
      {lead}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {tools}
        <PreferencesMenu />
        <SessionButton isOffered={offersSignIn} returnTo={`${pathname}${search}${hash}`} chosenFor={signInFor} />
      </div>
    </header>
  );
}
