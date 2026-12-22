import type { RouteObject } from 'react-router';
import { ErrorPage } from './ErrorPage';
import { GroupPage } from './GroupPage';
import { HomePage } from './HomePage';
import { NotFoundPage } from './NotFoundPage';
import { ResourcePage } from './ResourcePage';

export const pages: RouteObject[] = [
  {
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'actions/:tag?', element: <GroupPage /> },
      { path: 'r/*', element: <ResourcePage /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
