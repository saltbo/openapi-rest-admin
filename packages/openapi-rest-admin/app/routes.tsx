import type { RouteObject } from "react-router-dom";
import { Layout } from "./app";
import Home from "./pages/Home";
import ResourceDetail from "./pages/resource-explorer/Detail";
import ResourceList from "./pages/resource-explorer/List";
import { useResource } from "./pages/resource-explorer/hooks/useResource";
import AuthCallback from "./pages/auth/AuthCallback";
import { useConnectionVersion } from "./hooks/useConnectionVersion";
import { RouterErrorBoundary } from "./components/ui";

export default function ResourceRoute() {
  const { service, showsRecord, resourcePath } = useResource();
  const version = useConnectionVersion(service?.getConnection());
  const key = `${version} ${resourcePath}`;
  return showsRecord ? <ResourceDetail key={key} /> : <ResourceList key={key} />;
}

export const routes: RouteObject[] = [
  {
    path: "/",
    element: <Layout />,
    errorElement: <RouterErrorBoundary />,
    children: [
      // 首页
      {
        index: true,
        element: <Home />,
      },
      // 资源浏览器路由
      {
        path: "r/*",
        element: <ResourceRoute />,
      },
      // 认证相关路由
      {
        path: "auth",
        children: [
          {
            path: "callback",
            element: <AuthCallback />,
          },
        ],
      },
    ],
  },
];
