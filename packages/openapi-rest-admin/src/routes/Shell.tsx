import { MenuIcon } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { Link, Outlet, useLocation, useMatch } from 'react-router';
import { ConnectionButton } from '~/features/connection';
import { Navigation } from '~/features/navigation';
import { useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { ServiceMark } from '~/shared/ui/marks';
import { Panel } from '~/shared/ui/panel';
import { SheetFrame } from '~/shared/ui/sheet-frame';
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
  const name = siteTitle ?? parser.getDocumentInfo().title;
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
              <Link to={base || '/'} className="flex min-w-0 items-center gap-2 rounded-md px-1 py-0.5 font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring">
                <ServiceMark name={name} />
                <span className="truncate">{name}</span>
              </Link>
            )}
          </>
        }
        tools={<ConnectionButton isCompact />}
        offersSignIn={offersSignIn}
        signInFor={sharesSignIn ? undefined : connection}
      />
      <div className="flex flex-1 flex-col @4xl/admin:flex-row">
        <aside className="sticky top-11 hidden h-[calc(var(--admin-height,100dvh)-2.75rem)] w-60 shrink-0 overflow-y-auto px-2 pt-0.5 pb-4 @4xl/admin:block">
          <Navigation current={current ?? group ?? null} />
        </aside>
        <SheetFrame>
          <Outlet context={name} />
        </SheetFrame>
      </div>
      <Panel title={t.resources} side="left" isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)}>
        <Navigation current={current ?? group ?? null} onNavigate={() => setIsMenuOpen(false)} />
      </Panel>
    </div>
  );
}
