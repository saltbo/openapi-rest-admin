import type { RouteObject } from 'react-router';
import { CALLBACK_PATH, SignInReturn } from '~/features/session';
import { ErrorPage } from './ErrorPage';
import { HomePage } from './HomePage';
import { NotFoundPage } from './NotFoundPage';
import { ResourcePage } from './ResourcePage';

export const pages = (home: string): RouteObject[] => [
  {
    errorElement: <ErrorPage />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'r/*', element: <ResourcePage /> },
      { path: CALLBACK_PATH.slice(1), element: <SignInReturn home={home} /> },
      { path: '*', element: <NotFoundPage /> },
    ],
  },
];
