import { createBrowserRouter, RouterProvider, Outlet } from "react-router-dom";
import { AppLayout } from "./components/layout/AppLayout";
import { AuthProvider } from "./components/auth/AuthContext";
import { ConfigProvider } from "./lib/config/ConfigContext";
import type { RuntimeConfig } from "~/lib/config/types";
import { routes } from "./routes";
import { createDefaultConfig } from "./lib/config/config";

import "@ant-design/v5-patch-for-react-19";
import "./app.css";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { AuthService } from "./lib/auth/authService";
import { useEffect, useState } from "react";

export default function App(configuration?: RuntimeConfig) {
  if (!configuration?.openapiDocUrl) {
    configuration = createDefaultConfig();
    console.warn("No configuration provided, using default configuration.");
  }

  // Set the document title if siteTitle is provided in the configuration
  useEffect(() => {
    if (configuration?.siteTitle) {
      document.title = configuration.siteTitle;
    }
  }, [configuration?.siteTitle]);

  const [{ auth, queryClient, router }] = useState(() => start(configuration));

  return (
    <ConfigProvider config={configuration}>
      <QueryClientProvider client={queryClient}>
        <AuthProvider service={auth}>
          <RouterProvider router={router} />
        </AuthProvider>
      </QueryClientProvider>
    </ConfigProvider>
  );
}

// The sign-in answer has to leave the address before the router reads it
function start(configuration: RuntimeConfig) {
  const auth = new AuthService(configuration);
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 5 * 60 * 1000, // 5 minutes
        gcTime: 10 * 60 * 1000, // 10 minutes
        retry: false,
      },
    },
  });
  return { auth, queryClient, router: createBrowserRouter(routes, { basename: configuration.basename }) };
}

export function Layout() {
  return (
    <AppLayout>
      <Outlet />
    </AppLayout>
  );
}
