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
  introduction?: ReactNode;
  children?: ReactNode;
}

export function Header({ lead, tools, offersSignIn, signInFor, introduction, children }: HeaderProps) {
  const { pathname, search, hash } = useLocation();
  return (
    <header
      data-frame
      className={`z-30 flex shrink-0 items-center gap-1 bg-background px-2 text-foreground @4xl/admin:sticky @4xl/admin:top-0 ${introduction ? 'min-h-12 flex-wrap' : 'sticky top-0 h-12'} @4xl/admin:h-(--admin-height,100dvh) @4xl/admin:w-60 @4xl/admin:flex-col @4xl/admin:items-stretch @4xl/admin:flex-nowrap @4xl/admin:gap-0 @4xl/admin:px-0`}
    >
      <div className="flex min-w-0 items-center gap-1 @4xl/admin:h-13 @4xl/admin:shrink-0 @4xl/admin:px-3">{lead}</div>
      {children && <div className="hidden min-h-0 flex-1 @4xl/admin:block">{children}</div>}
      {introduction && <div className="scroller order-last basis-full px-2 pb-4 @4xl/admin:order-none @4xl/admin:min-h-0 @4xl/admin:flex-1 @4xl/admin:basis-auto @4xl/admin:overflow-y-auto @4xl/admin:px-4 @4xl/admin:pt-2">{introduction}</div>}
      <div className="ml-auto flex shrink-0 items-center gap-0.5 @4xl/admin:mt-auto @4xl/admin:ml-0 @4xl/admin:h-11 @4xl/admin:border-t @4xl/admin:px-2">
        {tools}
        <SessionButton isOffered={offersSignIn} returnTo={`${pathname}${search}${hash}`} chosenFor={signInFor} />
        <span className="@4xl/admin:ml-auto">
          <PreferencesMenu />
        </span>
      </div>
    </header>
  );
}
