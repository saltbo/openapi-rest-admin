import { MenuIcon } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { Link, Outlet, useLocation } from 'react-router';
import { ConnectionButton } from '~/features/connection';
import { Navigation } from '~/features/navigation';
import { PreferencesMenu } from '~/features/preferences';
import { SessionButton } from '~/features/session';
import { useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { titleOf } from '~/shared/lib/names';
import { Button } from '~/shared/ui/button';
import { Panel } from '~/shared/ui/panel';

export function Shell({ siteTitle }: { siteTitle?: string }) {
  const t = useText();
  const { parser, base, addressOf } = useApi();
  const { pathname, search, hash } = useLocation();
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const title = siteTitle ?? parser.getDocumentInfo().title;
  const current = useMemo(() => parser.locate(addressOf(pathname))?.resource ?? null, [parser, pathname, addressOf]);
  useDocumentTitle(siteTitle, current && titleOf(current.name));

  return (
    <div className="@container/admin flex min-h-dvh flex-col">
      <header className="sticky top-0 z-20 flex h-12 items-center gap-1 border-b bg-background px-3 @4xl/admin:px-4">
        <Button variant="ghost" size="icon" className="@4xl/admin:hidden" aria-label={t.menu} onClick={() => setIsMenuOpen(true)}>
          <MenuIcon />
        </Button>
        <Link to={base || '/'} className="min-w-0 truncate rounded-md px-1 font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
          {title}
        </Link>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <ConnectionButton isCompact />
          <PreferencesMenu />
          <SessionButton returnTo={`${pathname}${search}${hash}`} />
        </div>
      </header>
      <div className="flex flex-1">
        <aside className="sticky top-12 hidden h-[calc(100dvh-3rem)] w-64 shrink-0 overflow-y-auto border-r bg-sidebar p-3 @4xl/admin:block">
          <Navigation current={current} />
        </aside>
        <main className="min-w-0 flex-1 p-4 @4xl/admin:px-8 @4xl/admin:py-6">
          <Outlet />
        </main>
      </div>
      <Panel title={t.resources} side="left" isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)}>
        <Navigation current={current} onNavigate={() => setIsMenuOpen(false)} />
      </Panel>
    </div>
  );
}

function useDocumentTitle(siteTitle: string | undefined, page: string | null) {
  useEffect(() => {
    if (!siteTitle) return;
    const before = document.title;
    document.title = page ? `${page} · ${siteTitle}` : siteTitle;
    return () => {
      document.title = before;
    };
  }, [siteTitle, page]);
}
