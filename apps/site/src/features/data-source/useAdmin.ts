import { useEffect, useState } from 'react';

const OVERLAY = '[role=dialog]:not([data-slot=toast]), [role=alertdialog]';

export interface ShownAdmin {
  pathname: string;
  isCovered: boolean;
}

export function useAdmin(host: HTMLElement | null): ShownAdmin {
  const [shown, setShown] = useState<ShownAdmin>({ pathname: location.pathname, isCovered: false });
  useEffect(() => {
    const surface = host?.firstElementChild?.shadowRoot;
    if (!surface) return;
    const look = () => {
      const next = { pathname: location.pathname, isCovered: surface.querySelector(OVERLAY) !== null };
      setShown((current) => (current.pathname === next.pathname && current.isCovered === next.isCovered ? current : next));
    };
    const observer = new MutationObserver(look);
    observer.observe(surface, { childList: true, subtree: true });
    look();
    return () => observer.disconnect();
  }, [host]);
  return shown;
}
