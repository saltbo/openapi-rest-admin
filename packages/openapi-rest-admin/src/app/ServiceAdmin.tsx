import { QueryClientProvider, useQuery } from '@tanstack/react-query';
import { PreferencesMenu } from '~/features/preferences';
import { AuthProvider, useAuth } from '~/features/session';
import { Shell } from '~/routes/Shell';
import { AdapterError, ApiProvider, openApi } from '~/shared/api';
import { useText } from '~/shared/lib/language';
import { Alert, AlertDescription, AlertTitle } from '~/shared/ui/alert';
import { Button } from '~/shared/ui/button';
import { Spinner } from '~/shared/ui/spinner';
import { Toaster } from '~/shared/ui/toast';
import type { Service } from './service';

interface ServiceAdminProps {
  service: Service;
  base?: string;
}

export function ServiceAdmin({ service, base }: ServiceAdminProps) {
  return (
    <QueryClientProvider client={service.queries}>
      <AuthProvider service={service.auth}>
        <Toaster toastManager={service.toasts}>
          <OpenedService service={service} base={base} />
        </Toaster>
      </AuthProvider>
    </QueryClientProvider>
  );
}

function OpenedService({ service: { config }, base }: ServiceAdminProps) {
  const t = useText();
  const { auth, state } = useAuth();
  const opened = useQuery({
    queryKey: ['api'],
    staleTime: Number.POSITIVE_INFINITY,
    gcTime: Number.POSITIVE_INFINITY,
    structuralSharing: false,
    queryFn: async () => {
      const api = await openApi(config, auth);
      const server = auth.returnedFrom?.server;
      if (server && api.connection.servers.some(({ url }) => url === server.url)) api.connection.selectServer(server);
      return api;
    },
    enabled: Boolean(config.openapiDocUrl) && state.status !== 'starting',
  });

  if (opened.data) {
    return (
      <ApiProvider api={opened.data} base={base}>
        <Shell siteTitle={config.siteTitle} />
      </ApiProvider>
    );
  }
  if (!config.openapiDocUrl) return <Problem title={t.noDocument} message={t.noDocumentHint} />;
  if (opened.error) {
    const title = opened.error instanceof AdapterError ? t.adapterRefused : t.apiNotOpened;
    return <Problem title={title} message={opened.error.message} onRetry={() => void opened.refetch()} />;
  }
  return (
    <div className="flex min-h-dvh items-center justify-center gap-2 text-muted-foreground">
      <Spinner aria-hidden="true" />
      <p role="status">{t.openingApi}</p>
    </div>
  );
}

function Problem({ title, message, onRetry }: { title: string; message: string; onRetry?: () => void }) {
  const t = useText();
  return (
    <main className="mx-auto flex min-h-dvh max-w-2xl flex-col items-start justify-center gap-4 p-4">
      <Alert variant="destructive">
        <AlertTitle>{title}</AlertTitle>
        <AlertDescription className="whitespace-pre-wrap wrap-anywhere">{message}</AlertDescription>
      </Alert>
      <div className="flex gap-2">
        {onRetry && (
          <Button variant="outline" onClick={onRetry}>
            {t.retry}
          </Button>
        )}
        <PreferencesMenu />
      </div>
    </main>
  );
}
