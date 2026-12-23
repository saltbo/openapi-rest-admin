import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { messageOf } from '~/features/connection';
import { PreferencesMenu } from '~/features/preferences';
import { useAuth } from '~/features/session';
import { ConsoleFrame } from '~/routes/ConsoleFrame';
import { Problem } from '~/routes/Problem';
import { Shell } from '~/routes/Shell';
import { AdapterError, ApiError, ApiProvider, openApi } from '~/shared/api';
import { identityOf } from '~/shared/lib/identity';
import { type Dictionary, useText } from '~/shared/lib/language';
import { useHue } from '~/shared/ui/hue';
import { ServiceMark } from '~/shared/ui/marks';
import { Opening } from '~/shared/ui/opening';
import { Toaster } from '~/shared/ui/toast';
import type { Service } from './service';

interface ServiceAdminProps {
  service: Service;
  inConsole?: { id: string; base: string; usesSignIn: boolean; title?: string; lead?: ReactNode };
}

export function ServiceAdmin({ service, inConsole }: ServiceAdminProps) {
  return (
    <QueryClientProvider client={service.queries}>
      <Toaster toastManager={service.toasts}>
        <OpenedService service={service} inConsole={inConsole} />
      </Toaster>
    </QueryClientProvider>
  );
}

function OpenedService({ service: { config, session, waitsForSession }, inConsole }: ServiceAdminProps) {
  const t = useText();
  const { auth, state } = useAuth();
  const opened = useQuery({
    queryKey: ['api'],
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
    structuralSharing: false,
    queryFn: async () => {
      const api = await openApi(config, session);
      const server = auth.returnedFrom?.server;
      if (server && api.connection.servers.some(({ url }) => url === server.url)) api.connection.selectServer(server);
      return api;
    },
    enabled: Boolean(config.openapiDocUrl) && !(waitsForSession && state.status === 'starting'),
  });

  const name = config.siteTitle ?? opened.data?.parser.getDocumentInfo().title;
  const id = inConsole?.id ?? name;
  useHue(id === undefined ? undefined : identityOf(id).hue);

  if (opened.data) {
    return (
      <ApiProvider api={opened.data} base={inConsole?.base} serviceId={id} serviceName={name}>
        <Shell siteTitle={config.siteTitle} consoleTitle={inConsole?.title} lead={inConsole?.lead} sharesSignIn={Boolean(inConsole)} offersSignIn={inConsole?.usesSignIn} />
      </ApiProvider>
    );
  }
  const instead = !config.openapiDocUrl ? (
    <Problem title={t.noDocument} message={t.noDocumentHint} />
  ) : opened.error ? (
    <Problem {...explain(opened.error, t)} onRetry={() => void opened.refetch()}>
      {!inConsole && <PreferencesMenu />}
    </Problem>
  ) : (
    <Opening text={t.openingApi} />
  );
  if (inConsole) {
    return (
      <ConsoleFrame isOfService offersSignIn={inConsole.usesSignIn} lead={inConsole.lead ?? <OnlyService id={inConsole.id} name={config.siteTitle!} />}>
        {instead}
      </ConsoleFrame>
    );
  }
  return <main className="mx-auto flex min-h-(--admin-height,100dvh) max-w-2xl flex-col justify-center p-4">{instead}</main>;
}

function OnlyService({ id, name }: { id: string; name: string }) {
  return (
    <span className="flex min-w-0 items-center gap-2.5 px-1.5 text-base font-semibold">
      <ServiceMark id={id} name={name} isOnBand />
      <span className="truncate">{name}</span>
    </span>
  );
}

function explain(error: Error, t: Dictionary): { title: string; message: string } {
  if (error instanceof AdapterError) return { title: t.adapterRefused, message: error.message };
  const cause = error instanceof ApiError ? error : error.cause;
  return { title: t.apiNotOpened, message: cause instanceof ApiError ? messageOf(cause, t) : error.message };
}
