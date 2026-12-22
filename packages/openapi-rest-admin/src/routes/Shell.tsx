import { MenuIcon } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { Link, Outlet, useLocation, useMatch } from 'react-router';
import { ConnectionButton } from '~/features/connection';
import { Navigation } from '~/features/navigation';
import { useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Panel } from '~/shared/ui/panel';
import { Header } from './Header';
import { useDocumentTitle } from './useDocumentTitle';

interface ShellProps {
  siteTitle?: string;
  consoleTitle?: string;
  lead?: ReactNode;
  sharesSignIn: boolean;
  offersSignIn?: boolean;
}

export function Shell({ siteTitle, consoleTitle, lead, sharesSignIn, offersSignIn }: ShellProps) {
  const t = useText();
  const { parser, connection, base, addressOf } = useApi();
  const { pathname } = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const current = useMemo(() => parser.locate(addressOf(pathname))?.resource ?? null, [parser, pathname, addressOf]);
  const groupTag = useMatch(`${base}/actions/:tag?`)?.params;
  const group = groupTag && (parser.getActionGroups().find(({ tag }) => tag === (groupTag.tag ?? '')) ?? null);
  useDocumentTitle(siteTitle && (current?.title ?? (group && (group.tag || t.actions))), siteTitle, consoleTitle);

  return (
    <div className="@container/admin flex min-h-(--admin-height,100dvh) flex-col">
      <Header
        lead={
          <>
            <Button variant="ghost" size="icon" className="@4xl/admin:hidden" aria-label={t.menu} onClick={() => setIsMenuOpen(true)}>
              <MenuIcon />
            </Button>
            {lead ?? (
              <Link to={base || '/'} className="min-w-0 truncate rounded-md px-1 font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring">
                {siteTitle ?? parser.getDocumentInfo().title}
              </Link>
            )}
          </>
        }
        tools={<ConnectionButton isCompact />}
        offersSignIn={offersSignIn}
        signInFor={sharesSignIn ? undefined : connection}
      />
      <div className="flex flex-1">
        <aside className="sticky top-12 hidden h-[calc(var(--admin-height,100dvh)-3rem)] w-64 shrink-0 overflow-y-auto border-r bg-sidebar p-3 @4xl/admin:block">
          <Navigation current={current ?? group ?? null} />
        </aside>
        <main className="min-w-0 flex-1 p-4 @4xl/admin:px-8 @4xl/admin:py-6">
          <Outlet />
        </main>
      </div>
      <Panel title={t.resources} side="left" isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)}>
        <Navigation current={current ?? group ?? null} onNavigate={() => setIsMenuOpen(false)} />
      </Panel>
    </div>
  );
}
