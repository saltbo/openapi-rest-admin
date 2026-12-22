import { type CSSProperties, type ReactNode, useCallback, useState } from 'react';
import { DataSourceBar, useAdmin } from '~/features/data-source';
import type { RealState } from '~/shared/config/site';

interface AdminFrameProps {
  isSimulated: boolean;
  mount: (selector: string) => { unmount: () => void };
  links: (pathname: string) => ReactNode;
  stateOf?: (pathname: string) => RealState | undefined;
}

const PLACE = 'admin';

export function AdminFrame({ isSimulated, mount, links, stateOf }: AdminFrameProps) {
  const [host, setHost] = useState<HTMLElement | null>(null);
  const [barHeight, setBarHeight] = useState(0);
  const { pathname, isCovered } = useAdmin(host);
  const place = useCallback(
    (element: HTMLDivElement) => {
      const { unmount } = mount(`#${PLACE}`);
      setHost(element);
      return unmount;
    },
    [mount],
  );
  return (
    <>
      <DataSourceBar isSimulated={isSimulated} state={stateOf?.(pathname)} isCovered={isCovered} onHeight={setBarHeight}>
        {links(pathname)}
      </DataSourceBar>
      <div id={PLACE} ref={place} style={{ '--admin-height': `calc(100dvh - ${barHeight}px)` } as CSSProperties} />
    </>
  );
}
