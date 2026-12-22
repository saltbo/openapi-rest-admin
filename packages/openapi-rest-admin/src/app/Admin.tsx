import { type createBrowserRouter, type RouteObject, RouterProvider } from 'react-router';
import { AuthProvider, AuthService, CALLBACK_PATH, type SignInConfig } from '~/features/session';
import { pages } from '~/routes';
import { SignInReturnPage } from '~/routes/SignInReturnPage';
import { createService, type Service, type ServiceConfig } from './service';
import { ServiceAdmin } from './ServiceAdmin';
import { Surface } from './Surface';

export interface Application {
  auth: AuthService;
  routes: RouteObject[];
  dispose: () => void;
}

export function createAdmin(config: ServiceConfig & SignInConfig): Application {
  const auth = new AuthService(config);
  const server = config.server && new URL(config.server, document.baseURI).href.replace(/\/$/, '');
  const service: Service = createService({ ...config, server }, auth, true);
  return {
    auth,
    routes: [{ path: '/', element: <ServiceAdmin service={service} />, children: [{ path: CALLBACK_PATH, element: <SignInReturnPage /> }, ...pages] }],
    dispose: () => {
      void auth.dispose();
      service.queries.clear();
    },
  };
}

export function Running({ auth, router }: { auth: AuthService; router: ReturnType<typeof createBrowserRouter> }) {
  return (
    <Surface>
      <AuthProvider service={auth}>
        <RouterProvider router={router} />
      </AuthProvider>
    </Surface>
  );
}
