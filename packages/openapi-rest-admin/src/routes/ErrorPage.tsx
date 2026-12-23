import { useRouteError } from 'react-router';
import { RequestError } from '~/features/connection';
import { useText } from '~/shared/lib/language';

export function ErrorPage() {
  const t = useText();
  const error = useRouteError();
  return (
    <div className="flex max-w-2xl flex-col gap-4 p-4 @4xl/admin:p-6">
      <h1 className="text-xl font-semibold tracking-tight">{t.pageBroke}</h1>
      <RequestError error={error instanceof Error ? error : new Error(String(error))} />
    </div>
  );
}
