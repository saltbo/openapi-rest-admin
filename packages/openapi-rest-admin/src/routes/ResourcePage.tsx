import { useMemo } from 'react';
import { useLocation } from 'react-router';
import { RecordPage, RecordsPage, ValuesPage } from '~/features/records';
import { missingValuesOf, useApi } from '~/shared/api';
import { NotFoundPage } from './NotFoundPage';

export function ResourcePage() {
  const { pathname } = useLocation();
  const { parser, addressOf } = useApi();
  const address = addressOf(pathname);
  const located = useMemo(() => parser.locate(address), [parser, address]);
  if (!located) return <NotFoundPage />;
  const { resource, showsRecord } = located;
  if (missingValuesOf(resource.id, address).length > 0) return <ValuesPage key={address} resource={resource} address={address} />;
  return showsRecord ? <RecordPage key={address} resource={resource} address={address} /> : <RecordsPage key={address} resource={resource} address={address} />;
}
