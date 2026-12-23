import type { ReactNode } from 'react';
import { PreferencesProvider, useShownTheme } from '~/features/preferences';
import { useLanguage } from '~/shared/lib/language';
import { HueSurface } from '~/shared/ui/hue';
import { PortalSurface } from '~/shared/ui/in-admin';

export function Surface({ children }: { children: ReactNode }) {
  return (
    <PreferencesProvider>
      <Themed>{children}</Themed>
    </PreferencesProvider>
  );
}

function Themed({ children }: { children: ReactNode }) {
  return (
    <HueSurface theme={useShownTheme()} lang={useLanguage()}>
      <PortalSurface>{children}</PortalSurface>
    </HueSurface>
  );
}
