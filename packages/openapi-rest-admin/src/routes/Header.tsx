import type { ReactNode } from 'react';
import { PreferencesMenu } from '~/features/preferences';
import { SessionButton } from '~/features/session';
import type { ApiConnection } from '~/shared/api';
import { useLocation } from 'react-router';

interface HeaderProps {
  lead: ReactNode;
  tools?: ReactNode;
  offersSignIn?: boolean;
  signInFor?: ApiConnection;
}

export function Header({ lead, tools, offersSignIn, signInFor }: HeaderProps) {
  const { pathname, search, hash } = useLocation();
  return (
    <header className="sticky top-0 z-20 flex h-11 shrink-0 items-center gap-1 bg-sidebar px-2 @4xl/admin:px-3">
      {lead}
      <div className="ml-auto flex shrink-0 items-center gap-1">
        {tools}
        <PreferencesMenu />
        <SessionButton isOffered={offersSignIn} returnTo={`${pathname}${search}${hash}`} chosenFor={signInFor} />
      </div>
    </header>
  );
}
