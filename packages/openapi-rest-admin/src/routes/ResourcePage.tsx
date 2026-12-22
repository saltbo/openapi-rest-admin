import { useMemo } from 'react';
import { useLocation } from 'react-router';
import { ContentPage, ObjectPage, RecordPage, RecordsPage, UnlistedPage, ValuesPage } from '~/features/records';
import { hasList, missingValuesOf, useApi } from '~/shared/api';
import { NotFoundPage } from './NotFoundPage';

export function ResourcePage() {
  const { pathname } = useLocation();
  const { parser, addressOf } = useApi();
  const address = addressOf(pathname);
  const located = useMemo(() => parser.locate(address), [parser, address]);
  if (!located) return <NotFoundPage />;
  const { resource, showsRecord } = located;
  if (missingValuesOf(resource.id, address).length > 0) return <ValuesPage key={address} resource={resource} address={address} />;
  if (resource.kind === 'content') return <ContentPage key={address} resource={resource} address={address} />;
  if (resource.kind === 'object') return <ObjectPage key={address} resource={resource} address={address} />;
  if (showsRecord) return <RecordPage key={address} resource={resource} address={address} />;
  return hasList(resource) ? <RecordsPage key={address} resource={resource} address={address} /> : <UnlistedPage key={address} resource={resource} address={address} />;
}
