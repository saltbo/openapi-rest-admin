import { type CSSProperties, type ReactNode, useCallback, useState } from 'react';
import { DataSourceBar, useAdmin } from '~/features/data-source';

interface AdminFrameProps {
  isSimulated: boolean;
  mount: (selector: string) => { unmount: () => void };
  links: (pathname: string) => ReactNode;
}

const PLACE = 'admin';

export function AdminFrame({ isSimulated, mount, links }: AdminFrameProps) {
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
      <DataSourceBar isSimulated={isSimulated} isCovered={isCovered} onHeight={setBarHeight}>
        {links(pathname)}
      </DataSourceBar>
      <div id={PLACE} ref={place} style={{ '--admin-height': `calc(100dvh - ${barHeight}px)` } as CSSProperties} />
    </>
  );
}
