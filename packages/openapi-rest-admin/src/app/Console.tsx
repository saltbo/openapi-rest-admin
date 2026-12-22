import { Navigate, Outlet, useParams } from 'react-router';
import type { ConsoleConfig, ConsoleOptions, ConsoleService } from '../../console.d.ts';
import { pageOfService, type ServiceEntry } from '~/features/services';
import { AuthService, CALLBACK_PATH } from '~/features/session';
import { ConsoleFrame } from '~/routes/ConsoleFrame';
import { ConsoleLead } from '~/routes/ConsoleLead';
import { NothingHere } from '~/routes/NothingHere';
import { pages } from '~/routes';
import { SignInReturnPage } from '~/routes/SignInReturnPage';
import { ServicesPage } from '~/routes/ServicesPage';
import { forwardedFetch } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Toaster, createToastManager } from '~/shared/ui/toast';
import type { Application } from './Admin';
import { createService, NO_SESSION, type Service, sharedSession } from './service';
import { ServiceAdmin } from './ServiceAdmin';

interface OpenConsole {
  title?: string;
  services: Map<string, Service>;
  entries: ServiceEntry[];
}

export function createConsole({ title, oidc, services }: ConsoleConfig, { basename = '/', codeOf }: ConsoleOptions = {}): Application {
  const home = new URL(`${basename.replace(/\/+$/, '')}/`, window.location.origin).href;
  const auth = new AuthService({
    oidcIssuer: oidc?.issuer,
    oidcClientId: oidc?.clientId,
    oidcRedirectUri: `${home}${CALLBACK_PATH.slice(1)}`,
    oidcScope: oidc?.scope,
    oidcAudience: oidc?.audience,
  }, 'console');
  const open = (service: ConsoleService): Service => {
    const { id, name, openapiDocUrl, adapter, auth: way, forwarded } = service;
    const server = new URL(service.server, home).href.replace(/\/$/, '');
    const code = codeOf?.(service);
    const send = code?.fetch ?? (forwarded ? forwardedFetch(`${home}forward/${id}`) : undefined);
    const usesSignIn = way === 'oidc';
    return createService(
      { siteTitle: name, openapiDocUrl, adapter, server, fetch: send, hooks: code?.hooks },
      usesSignIn ? sharedSession(auth, server) : NO_SESSION,
      usesSignIn,
    );
  };
  const opened = new Map(services.map((service) => [service.id, open(service)]));
  const entries = services.map(({ id, name, group, auth: way }) => ({ id, name, group, server: opened.get(id)!.config.server!, usesSignIn: way === 'oidc' }));
  const shown: OpenConsole = { title, services: opened, entries };
  const toasts = createToastManager();
  return {
    auth,
    routes: [
      {
        path: '/',
        element: (
          <Toaster toastManager={toasts}>
            <Outlet />
          </Toaster>
        ),
        children: [
          { index: true, element: <Home {...shown} /> },
          { path: CALLBACK_PATH, element: <SignedIn {...shown} /> },
          { path: 's/:id', element: <OneService {...shown} />, children: pages },
          { path: '*', element: <NoSuchPage {...shown} /> },
        ],
      },
    ],
    dispose: () => {
      void auth.dispose();
      for (const { queries } of opened.values()) queries.clear();
    },
  };
}

function Home({ title, entries }: OpenConsole) {
  const t = useText();
  if (entries.length === 1) return <Navigate to={pageOfService(entries[0].id)} replace />;
  return <ServicesPage title={title ?? t.services} services={entries} />;
}

function OneService({ title, services, entries }: OpenConsole) {
  const t = useText();
  const { id = '' } = useParams();
  const service = services.get(id);
  const current = entries.find((entry) => entry.id === id);
  if (!service || !current) return <Missing title={title} entries={entries} what={t.serviceUnknown(id)} hint={t.serviceUnknownHint} />;
  const name = title ?? t.services;
  const isAlone = entries.length === 1;
  return (
    <ServiceAdmin
      key={id}
      service={service}
      inConsole={{
        base: pageOfService(id),
        usesSignIn: current.usesSignIn,
        ...(!isAlone && { title: name, lead: <ConsoleLead title={name} services={entries} current={current} /> }),
      }}
    />
  );
}

function SignedIn({ title, entries }: OpenConsole) {
  const t = useText();
  return (
    <ConsoleFrame lead={<ConsoleLead title={title ?? t.services} services={entries} />}>
      <SignInReturnPage hasServices={entries.length > 1} />
    </ConsoleFrame>
  );
}

function NoSuchPage({ title, entries }: OpenConsole) {
  const t = useText();
  return <Missing title={title} entries={entries} what={t.pageNotFound} hint={t.noPageHint} />;
}

function Missing({ title, entries, what, hint }: Pick<OpenConsole, 'title' | 'entries'> & { what: string; hint: string }) {
  const t = useText();
  return (
    <ConsoleFrame lead={<ConsoleLead title={title ?? t.services} services={entries} />}>
      <NothingHere title={what} hint={hint} way={{ to: '/', text: entries.length > 1 ? t.allServices : t.allResources }} />
    </ConsoleFrame>
  );
}
