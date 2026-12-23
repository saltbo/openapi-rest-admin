import { MenuIcon } from 'lucide-react';
import { type ReactNode, useMemo, useState } from 'react';
import { Link, Outlet, useLocation, useMatch } from 'react-router';
import { ConnectionButton } from '~/features/connection';
import { Navigation } from '~/features/navigation';
import { useApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Button } from '~/shared/ui/button';
import { Panel } from '~/shared/ui/panel';
import { ServiceMark } from '~/shared/ui/marks';
import { Frame } from './Frame';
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
  const name = siteTitle ?? parser.getDocumentInfo().title;
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const current = useMemo(() => parser.locate(addressOf(pathname))?.resource ?? null, [parser, pathname, addressOf]);
  const groupTag = useMatch(`${base}/actions/:tag?`)?.params;
  const group = groupTag && (parser.getActionGroups().find(({ tag }) => tag === (groupTag.tag ?? '')) ?? null);
  useDocumentTitle(siteTitle && (current?.title ?? (group && (group.tag || t.actions))), siteTitle, consoleTitle);

  return (
    <Frame
      header={
      <Header
        lead={
          <>
            <Button variant="ghost" size="icon" className="@4xl/admin:hidden" aria-label={t.menu} onClick={() => setIsMenuOpen(true)}>
              <MenuIcon />
            </Button>
            {lead ?? (
              <Link to={base || '/'} className="flex min-h-8 min-w-0 items-center gap-2.5 rounded-md px-1 text-base font-semibold outline-none focus-visible:ring-3 focus-visible:ring-ring">
                <ServiceMark name={name} />
                <span className="truncate">{name}</span>
              </Link>
            )}
          </>
        }
        tools={<ConnectionButton isCompact />}
        offersSignIn={offersSignIn}
        signInFor={sharesSignIn ? undefined : connection}
      >
        <Navigation current={current ?? group ?? null} />
      </Header>
      }
    >
      <Outlet />
      <Panel title={t.resources} side="left" isOpen={isMenuOpen} onClose={() => setIsMenuOpen(false)}>
        <Navigation current={current ?? group ?? null} onNavigate={() => setIsMenuOpen(false)} />
      </Panel>
    </Frame>
  );
}
