import { type CSSProperties, type ReactNode, useCallback, useEffect, useState } from 'react';
import { DataSourceBar, useAdmin } from '~/features/data-source';
import type { OnNotApplied } from '~/features/simulation';
import type { RealState } from '~/shared/config/site';

interface AdminFrameProps {
  isSimulated: boolean;
  mount: (selector: string, onNotApplied: OnNotApplied) => { unmount: () => void };
  links: (pathname: string) => ReactNode;
  stateOf?: (pathname: string) => RealState | undefined;
}

const PLACE = 'admin';

export function AdminFrame({ isSimulated, mount, links, stateOf }: AdminFrameProps) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [barHeight, setBarHeight] = useState(0);
  const [ignored, setIgnored] = useState<{ resource: string; names: string[] }>();
  const { pathname, isCovered } = useAdmin(host);
  useEffect(() => setIgnored(undefined), [pathname]);
  const place = useCallback(
    (element: HTMLDivElement) => {
      const { unmount } = mount(`#${PLACE}`, (resource, names) => setIgnored((current) => (names.length > 0 ? { resource, names } : current?.resource === resource ? undefined : current)));
      setHost(element);
      return unmount;
    },
    [mount],
  );
  return (
    <>
      <DataSourceBar isSimulated={isSimulated} state={stateOf?.(pathname)} isCovered={isCovered} notApplied={ignored?.names} onHeight={setBarHeight}>
        {links(pathname)}
      </DataSourceBar>
      <div id={PLACE} ref={place} style={{ '--admin-height': `calc(100dvh - ${barHeight}px)` } as CSSProperties} />
    </>
  );
}
