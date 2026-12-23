import { useCallback, useState } from 'react';

export function useWide(least: number): [(element: HTMLElement | null) => (() => void) | undefined, boolean] {
  const [isWide, setIsWide] = useState(false);
  const measure = useCallback(
    (element: HTMLElement | null) => {
      if (!element) return undefined;
      const look = () => setIsWide(element.clientWidth >= least);
      look();
      const observer = new ResizeObserver(look);
      observer.observe(element);
      return () => observer.disconnect();
    },
    [least],
  );
  return [measure, isWide];
}
