import type { ReactNode } from 'react';
import { createBrowserRouter, type RouteObject, RouterProvider } from 'react-router';
import { PreferencesProvider, useShownTheme } from '~/features/preferences';
import { pages } from '~/routes';
import { useLanguage } from '~/shared/lib/language';
import { PortalSurface } from '~/shared/ui/in-admin';
import type { Service } from './service';
import { ServiceAdmin } from './ServiceAdmin';

export const routesOf = (service: Service): RouteObject[] => [{ path: '/', element: <ServiceAdmin service={service} />, children: pages('/') }];

export const createAdminRouter = (service: Service, basename?: string) => createBrowserRouter(routesOf(service), { basename });

export function Admin({ router }: { router: ReturnType<typeof createBrowserRouter> }) {
  return (
    <PreferencesProvider>
      <Surface>
        <RouterProvider router={router} />
      </Surface>
    </PreferencesProvider>
  );
}

function Surface({ children }: { children: ReactNode }) {
  return (
    <div data-theme={useShownTheme()} lang={useLanguage()}>
      <PortalSurface>{children}</PortalSurface>
    </div>
  );
}
