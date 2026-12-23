import { createContext, type ReactNode, useContext, useLayoutEffect, useState } from 'react';
import type { Hue } from '~/shared/lib/identity';

const SetHue = createContext<(hue: Hue | undefined) => void>(() => {});

export function HueSurface({ theme, lang, children }: { theme: 'light' | 'dark'; lang: string; children: ReactNode }) {
  const [hue, setHue] = useState<Hue>();
  return (
    <SetHue value={setHue}>
      <div data-theme={theme} data-hue={hue} lang={lang}>
        {children}
      </div>
    </SetHue>
  );
}

export function useHue(hue: Hue | undefined): void {
  const setHue = useContext(SetHue);
  useLayoutEffect(() => {
    setHue(hue);
    return () => setHue(undefined);
  }, [hue, setHue]);
}
